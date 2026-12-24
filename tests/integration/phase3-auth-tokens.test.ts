import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient, type AppDb } from "@/db/client";
import { apiTokens, profiles, rateLimits, user } from "@/db/schema";
import { createAuth } from "@/lib/auth";
import { parseConfig } from "@/lib/config";
import { runLazyCleanup } from "@/services/cleanup";
import { ServiceError } from "@/services/errors";
import { issueEvalToken } from "@/services/eval-token";
import { getProfile, saveProfile } from "@/services/profile";
import { checkRateLimit } from "@/services/rate-limit";
import {
  createToken,
  listTokens,
  revokeToken,
  verifyToken,
} from "@/services/tokens";

dotenv.config({ path: ".env.local" });
dotenv.config();

const dbUrl = process.env.DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb("Phase 3 accounts, profiles, tokens, and rate limits", () => {
  let db: AppDb;
  let close: () => Promise<void>;
  const createdUserIds: string[] = [];
  const rateLimitPrefix = `test_p3_${randomUUID().slice(0, 8)}`;

  beforeAll(() => {
    const client = createDbClient(dbUrl!);
    db = client.db;
    close = client.close;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db.delete(user).where(inArray(user.id, createdUserIds));
    }
    await db
      .delete(rateLimits)
      .where(like(rateLimits.key, `${rateLimitPrefix}%`));
    await close();
  });

  it("supports Better Auth sign-up, login, logout, and secure HttpOnly SameSite=Lax cookies", async () => {
    const email = `auth-${randomUUID()}@example.test`;
    const password = "StrongPassword123!";
    const httpsConfig = parseConfig({
      DATABASE_URL: dbUrl!,
      APP_URL: "https://twiggy-test.vercel.app",
      BETTER_AUTH_URL: "https://twiggy-test.vercel.app",
      BETTER_AUTH_SECRET: "phase-3-test-secret-at-least-32-characters-long",
    });
    const auth = createAuth(db, httpsConfig);

    // Sign up
    const signUpRes = await auth.handler(
      new Request("https://twiggy-test.vercel.app/api/auth/sign-up/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://twiggy-test.vercel.app",
        },
        body: JSON.stringify({
          name: "Test Diner",
          email,
          password,
        }),
      }),
    );
    expect(signUpRes.status).toBe(200);
    const signUpJson = (await signUpRes.json()) as {
      user: { id: string; isEval?: boolean };
    };
    createdUserIds.push(signUpJson.user.id);

    // Check cookie attributes (HttpOnly, Secure, SameSite=Lax)
    const setCookie = signUpRes.headers.get("set-cookie") ?? "";
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("secure");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");

    // Verify user.is_eval defaults to false and profile row was created
    const [dbUser] = await db
      .select()
      .from(user)
      .where(eq(user.id, signUpJson.user.id));
    expect(dbUser?.isEval).toBe(false);
    const profile = await getProfile(db, signUpJson.user.id);
    expect(profile).not.toBeNull();
    expect(profile?.onboardedAt).toBeNull();

    // Sign in
    const signInRes = await auth.handler(
      new Request("https://twiggy-test.vercel.app/api/auth/sign-in/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://twiggy-test.vercel.app",
        },
        body: JSON.stringify({ email, password }),
      }),
    );
    expect(signInRes.status).toBe(200);
    const cookieHeader = signInRes.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");

    // Sign out
    const signOutRes = await auth.handler(
      new Request("https://twiggy-test.vercel.app/api/auth/sign-out", {
        method: "POST",
        headers: {
          Cookie: cookieHeader,
          Origin: "https://twiggy-test.vercel.app",
        },
      }),
    );
    expect(signOutRes.status).toBe(200);

    // Session after sign-out is null
    const sessionAfter = await auth.api.getSession({
      headers: new Headers({ Cookie: cookieHeader }),
    });
    expect(sessionAfter).toBeNull();
  });

  it("validates, normalizes, and persists profiles (including custom avoid-terms)", async () => {
    const uid = `prof_${randomUUID()}`;
    createdUserIds.push(uid);
    await db.insert(user).values({
      id: uid,
      name: "Profile Tester",
      email: `${uid}@example.test`,
      isEval: false,
    });

    await expect(
      saveProfile(db, uid, {
        city: "Bengaluru",
        diet: "carnivore",
      }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    await expect(
      saveProfile(db, uid, {
        city: "Atlantis",
        diet: "veg",
      }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    const saved = await saveProfile(db, uid, {
      city: "Bangalore",
      addressText: "Indiranagar",
      diet: "vegetarian",
      allergens: ["moongfali", "sesame"],
      budgetDefault: 450,
    });
    expect(saved.city).toBe("Bengaluru");
    expect(saved.diet).toBe("veg");
    expect(saved.allergens).toEqual(["peanut"]);
    expect(saved.avoidTerms).toEqual(["sesame"]);
    expect(saved.budgetDefault).toBe(450);
    expect(saved.onboardedAt).not.toBeNull();

    const fetched = await getProfile(db, uid);
    expect(fetched?.city).toBe("Bengaluru");
    expect(fetched?.avoidTerms).toEqual(["sesame"]);
  });

  it("manages bearer tokens securely with isolation and identical failure paths", async () => {
    const uA = `tokA_${randomUUID()}`;
    const uB = `tokB_${randomUUID()}`;
    createdUserIds.push(uA, uB);
    await db.insert(user).values([
      { id: uA, name: "User A", email: `${uA}@example.test`, isEval: false },
      { id: uB, name: "User B", email: `${uB}@example.test`, isEval: false },
    ]);

    const tA = await createToken(db, uA, { kind: "user", label: "Cursor" });
    expect(tA.token.startsWith("tw_")).toBe(true);

    // Token hash is stored, never the raw token
    const [stored] = await db
      .select()
      .from(apiTokens)
      .where(eq(apiTokens.id, tA.id));
    expect(stored?.tokenHash).not.toBe(tA.token);
    expect(stored?.tokenHash).toMatch(/^[0-9a-f]{64}$/);

    // Verify succeeds and sets lastUsedAt
    const v1 = await verifyToken(db, tA.token);
    expect(v1).toEqual({ userId: uA, tokenId: tA.id, kind: "user" });

    // Listing for B does not reveal A's token, and B cannot revoke A's token
    const listB = await listTokens(db, uB);
    expect(listB).toEqual([]);
    const revokeByB = await revokeToken(db, uB, tA.id);
    expect(revokeByB).toBe(false);

    // Listing for A omits tokenHash
    const listA = await listTokens(db, uA);
    expect(listA.length).toBe(1);
    expect("tokenHash" in (listA[0] as unknown as Record<string, unknown>)).toBe(
      false,
    );

    // Missing, expired, and revoked all fail identically (null)
    expect(await verifyToken(db, "tw_does_not_exist")).toBeNull();
    expect(
      await verifyToken(db, tA.token, new Date(tA.expiresAt.getTime() + 1000)),
    ).toBeNull();
    expect(await revokeToken(db, uA, tA.id)).toBe(true);
    expect(await verifyToken(db, tA.token)).toBeNull();
  });

  it("enforces rate limits per key (301st request refused, other keys isolated)", async () => {
    const keyA = `${rateLimitPrefix}:A`;
    const keyB = `${rateLimitPrefix}:B`;
    const now = new Date("2026-12-24T12:15:00.000Z");

    // Pre-seed count to 299 so we test 300th (allowed) and 301st (refused) without 300 DB roundtrips
    const windowStart = new Date("2026-12-24T12:00:00.000Z");
    await db.insert(rateLimits).values({ key: keyA, windowStart, count: 299 });

    const r300 = await checkRateLimit(db, {
      key: keyA,
      limit: 300,
      windowSeconds: 3600,
      now,
    });
    expect(r300.allowed).toBe(true);
    expect(r300.count).toBe(300);

    const r301 = await checkRateLimit(db, {
      key: keyA,
      limit: 300,
      windowSeconds: 3600,
      now,
    });
    expect(r301.allowed).toBe(false);
    expect(r301.count).toBe(301);

    const rB = await checkRateLimit(db, {
      key: keyB,
      limit: 300,
      windowSeconds: 3600,
      now,
    });
    expect(rB.allowed).toBe(true);
    expect(rB.count).toBe(1);
  });

  it("issues eval tokens for all 4 diets, keeps unknown allergens, rejects invalid diet/city, and runs cleanup", async () => {
    for (const diet of ["veg", "jain", "eggetarian", "nonveg"] as const) {
      const { token } = await issueEvalToken(
        db,
        {
          diet,
          allergens: ["moongfali", "lupin"],
          city: "Bangalore",
          budget: 600,
        },
        { runCleanup: false },
      );
      const verified = await verifyToken(db, token);
      expect(verified).not.toBeNull();
      expect(verified?.kind).toBe("eval");
      createdUserIds.push(verified!.userId);

      const [u] = await db
        .select()
        .from(user)
        .where(eq(user.id, verified!.userId));
      expect(u?.isEval).toBe(true);

      const [p] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.userId, verified!.userId));
      expect(p?.city).toBe("Bengaluru");
      expect(p?.diet).toBe(diet);
      expect(p?.allergens).toEqual(["peanut"]);
      expect(p?.avoidTerms).toEqual(["lupin"]);
      expect(p?.budgetDefault).toBe(600);
    }

    await expect(
      issueEvalToken(db, { diet: "keto", city: "Bengaluru" }, { runCleanup: false }),
    ).rejects.toBeInstanceOf(ServiceError);
    await expect(
      issueEvalToken(db, { diet: "veg", city: "Mars" }, { runCleanup: false }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // Lazy cleanup removes only eval users older than 7 days
    const oldEvalId = `eval_old_${randomUUID()}`;
    const eightDaysAgo = new Date(Date.now() - 8 * 86_400_000);
    await db.insert(user).values({
      id: oldEvalId,
      name: "Old Eval",
      email: `${oldEvalId}@eval.invalid`,
      isEval: true,
      createdAt: eightDaysAgo,
      updatedAt: eightDaysAgo,
    });
    createdUserIds.push(oldEvalId);

    await runLazyCleanup(db);

    const remainingOld = await db
      .select()
      .from(user)
      .where(eq(user.id, oldEvalId));
    expect(remainingOld).toEqual([]);
  });
});
