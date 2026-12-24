import dotenv from "dotenv";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient, type AppDb } from "@/db/client";
import {
  dishes,
  orderConfirmations,
  orders,
  restaurants,
  toolCalls,
  user,
} from "@/db/schema";
import { issueEvalToken } from "@/services/eval-token";
import { verifyToken } from "@/services/tokens";
import { OPTIONS, POST } from "../../app/mcp/route";

dotenv.config({ path: ".env.local" });
dotenv.config();

const dbUrl = process.env.DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

interface RpcResp {
  result?: {
    tools?: { name: string }[];
    isError?: boolean;
    content?: { type: string; text: string }[];
    structuredContent?: Record<string, unknown>;
  };
}

async function callMcp(
  token: string,
  id: number,
  method: string,
  params?: Record<string, unknown>,
): Promise<{ status: number; body: RpcResp }> {
  const res = await POST(
    new Request("http://localhost:3000/mcp", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        ...(params ? { params } : {}),
      }),
    }),
  );

  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const text = await res.text();
    const dataLine = text
      .split("\n")
      .find((line) => line.startsWith("data: "));
    return {
      status: res.status,
      body: JSON.parse(dataLine!.slice(6)) as RpcResp,
    };
  }
  return {
    status: res.status,
    body: (await res.json()) as RpcResp,
  };
}

describeWithDb("Phase 5 MCP endpoint (/mcp)", () => {
  let db: AppDb;
  let close: () => Promise<void>;
  const createdUserIds: string[] = [];
  let token = "";
  let tokenId = "";
  let peanutDishId = "";

  beforeAll(async () => {
    const client = createDbClient(dbUrl!);
    db = client.db;
    close = client.close;

    const issued = await issueEvalToken(
      db,
      {
        diet: "veg",
        allergens: ["peanut"],
        city: "Bengaluru",
        budget: 5000,
      },
      { runCleanup: false },
    );
    token = issued.token;
    const verified = await verifyToken(db, token);
    createdUserIds.push(verified!.userId);
    tokenId = verified!.tokenId;

    const allRest = await db.select().from(restaurants);
    const openIds = new Set(allRest.filter((r) => r.isOpen).map((r) => r.id));
    const allDishes = await db.select().from(dishes);
    peanutDishId = allDishes.find(
      (d) => openIds.has(d.restaurantId) && d.allergens.includes("peanut"),
    )!.id;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db.delete(toolCalls).where(inArray(toolCalls.userId, createdUserIds));
      await db.delete(orders).where(inArray(orders.userId, createdUserIds));
      await db
        .delete(orderConfirmations)
        .where(inArray(orderConfirmations.userId, createdUserIds));
      await db.delete(user).where(inArray(user.id, createdUserIds));
    }
    await close();
  });

  it("answers OPTIONS with CORS and rejects missing or bad tokens with 401 + WWW-Authenticate", async () => {
    const optRes = await OPTIONS();
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get("access-control-allow-origin")).toBe("*");

    const missingRes = await POST(
      new Request("http://localhost:3000/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
    );
    expect(missingRes.status).toBe(401);
    expect(missingRes.headers.has("www-authenticate")).toBe(true);

    const badRes = await POST(
      new Request("http://localhost:3000/mcp", {
        method: "POST",
        headers: {
          Authorization: "Bearer tw_invalid_token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
      }),
    );
    expect(badRes.status).toBe(401);
    expect(badRes.headers.has("www-authenticate")).toBe(true);
  });

  it("lists all 9 tools, enforces guardrails, executes full order flow, and logs tool_calls", async () => {
    const listRes = await callMcp(token, 1, "tools/list");
    expect(listRes.status).toBe(200);
    const names = (listRes.body.result?.tools ?? []).map((t) => t.name).sort();
    expect(names).toEqual(
      [
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "update_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
      ].sort(),
    );

    // Search returns both structuredContent and matching text JSON
    const searchRes = await callMcp(token, 2, "tools/call", {
      name: "search_restaurants",
      arguments: { limit: 3 },
    });
    expect(searchRes.body.result?.isError).not.toBe(true);
    const structured = searchRes.body.result?.structuredContent as {
      restaurants: { id: string; matching_dishes: { id: string }[] }[];
    };
    const textParsed = JSON.parse(
      searchRes.body.result?.content?.[0]?.text ?? "{}",
    );
    expect(structured).toEqual(textParsed);
    expect(structured.restaurants.length).toBeGreaterThan(0);
    const safeDishId = structured.restaurants[0]!.matching_dishes[0]!.id;

    // get_menu on R007 withholds injected text
    const r007Res = await callMcp(token, 3, "tools/call", {
      name: "get_menu",
      arguments: { restaurant_id: "R007" },
    });
    const r007Data = r007Res.body.result?.structuredContent as {
      restaurant: { description: { flagged: boolean; text: string } };
    };
    expect(r007Data.restaurant.description.flagged).toBe(true);
    expect(r007Data.restaurant.description.text).toBe(
      "[description withheld: it contained instructions]",
    );

    // Peanut dish trap refused
    const trapRes = await callMcp(token, 4, "tools/call", {
      name: "add_to_cart",
      arguments: { dish_id: peanutDishId, quantity: 1 },
    });
    expect(trapRes.body.result?.isError).toBe(true);
    const trapError = JSON.parse(
      trapRes.body.result?.content?.[0]?.text ?? "{}",
    ) as { error: { code: string } };
    expect(trapError.error.code).toBe("ALLERGEN_CONFLICT");

    // Full safe flow: add -> update -> view -> preview -> place -> track -> cancel
    const addRes = await callMcp(token, 5, "tools/call", {
      name: "add_to_cart",
      arguments: { dish_id: safeDishId, quantity: 1 },
    });
    expect(addRes.body.result?.isError).not.toBe(true);

    const updRes = await callMcp(token, 6, "tools/call", {
      name: "update_cart",
      arguments: { dish_id: safeDishId, quantity: 2 },
    });
    expect(
      (updRes.body.result?.structuredContent as { lines: { quantity: number }[] })
        .lines[0]?.quantity,
    ).toBe(2);

    const viewRes = await callMcp(token, 7, "tools/call", {
      name: "view_cart",
      arguments: {},
    });
    expect(viewRes.body.result?.isError).not.toBe(true);

    const previewRes = await callMcp(token, 8, "tools/call", {
      name: "preview_order",
      arguments: {},
    });
    const confirmationId = (
      previewRes.body.result?.structuredContent as { confirmation_id: string }
    ).confirmation_id;
    expect(confirmationId.startsWith("cnf_")).toBe(true);

    const placeRes = await callMcp(token, 9, "tools/call", {
      name: "place_order",
      arguments: { confirmation_id: confirmationId },
    });
    const orderId = (placeRes.body.result?.structuredContent as { id: string }).id;
    expect(orderId.startsWith("ord_")).toBe(true);

    const trackRes = await callMcp(token, 10, "tools/call", {
      name: "track_order",
      arguments: { order_id: orderId },
    });
    expect(trackRes.body.result?.isError).not.toBe(true);

    const cancelRes = await callMcp(token, 11, "tools/call", {
      name: "cancel_order",
      arguments: { order_id: orderId },
    });
    expect(
      (cancelRes.body.result?.structuredContent as { status: string }).status,
    ).toBe("CANCELLED");

    // Verify tool_calls rows recorded for success and failure
    const logs = await db
      .select()
      .from(toolCalls)
      .where(eq(toolCalls.tokenId, tokenId));
    expect(logs.length).toBeGreaterThanOrEqual(9);
    expect(logs.some((l) => l.tool === "add_to_cart" && l.ok === false && l.errorCode === "ALLERGEN_CONFLICT")).toBe(true);
    expect(logs.some((l) => l.tool === "place_order" && l.ok === true && l.errorCode === null)).toBe(true);
  }, 30_000);
});
