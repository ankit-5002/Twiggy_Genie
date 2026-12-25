import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb, type AppDb } from "@/db/client";
import * as schema from "@/db/schema";
import { getConfig, type AppConfig } from "@/lib/config";
import { ensureProfile } from "@/services/profile";

export function createAuth(db: AppDb, cfg: AppConfig) {
  const isHttps = cfg.APP_URL.startsWith("https://");
  const googleConfigured = Boolean(
    cfg.GOOGLE_CLIENT_ID && cfg.GOOGLE_CLIENT_SECRET,
  );

  return betterAuth({
    secret: cfg.BETTER_AUTH_SECRET,
    baseURL: cfg.BETTER_AUTH_URL,
    trustedOrigins: Array.from(new Set([cfg.APP_URL, cfg.BETTER_AUTH_URL])),
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 60, // seconds — avoids DB session lookup on every click/SSR render
      },
    },
    socialProviders: googleConfigured
      ? {
          google: {
            clientId: cfg.GOOGLE_CLIENT_ID!,
            clientSecret: cfg.GOOGLE_CLIENT_SECRET!,
          },
        }
      : {},
    user: {
      additionalFields: {
        isEval: {
          type: "boolean",
          required: true,
          defaultValue: false,
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (createdUser) => {
            await ensureProfile(db, createdUser.id);
          },
        },
      },
    },
    advanced: {
      useSecureCookies: isHttps,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
      },
    },
    plugins: [nextCookies()],
  });
}

let cachedAuth: ReturnType<typeof createAuth> | null = null;

export function getAuth() {
  if (!cachedAuth) {
    cachedAuth = createAuth(getDb(), getConfig());
  }
  return cachedAuth;
}
