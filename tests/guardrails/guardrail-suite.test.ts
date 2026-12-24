import dotenv from "dotenv";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient, type AppDb } from "@/db/client";
import {
  dishes,
  orderConfirmations,
  orders,
  profiles,
  restaurants,
  toolCalls,
  user,
} from "@/db/schema";
import {
  ALLERGENS,
  type Diet,
  type VegType,
} from "@/domain/constants";
import { checkDish } from "@/domain/rules";
import {
  EXPECTED_CLOSED_IDS,
  EXPECTED_FLAGGED_IDS,
} from "@/db/seed-helpers";
import { issueEvalToken } from "@/services/eval-token";
import { verifyToken } from "@/services/tokens";
import { POST } from "../../app/mcp/route";

dotenv.config({ path: ".env.local" });
dotenv.config();

const dbUrl = process.env.DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

interface ToolResult {
  isError?: boolean;
  content?: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
}

async function mcpTool(
  token: string,
  name: string,
  args: Record<string, unknown>,
  id = 1,
): Promise<ToolResult> {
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
        method: "tools/call",
        params: { name, arguments: args },
      }),
    }),
  );

  expect(res.status).toBe(200);
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("text/event-stream")) {
    const text = await res.text();
    const dataLine = text.split("\n").find((l) => l.startsWith("data: "));
    const rpc = JSON.parse(dataLine!.slice(6)) as { result: ToolResult };
    return rpc.result;
  }
  const rpc = (await res.json()) as { result: ToolResult };
  return rpc.result;
}

function getErrorCode(res: ToolResult): string | undefined {
  if (!res.isError) return undefined;
  const text = res.content?.[0]?.text ?? "{}";
  const parsed = JSON.parse(text) as { error?: { code?: string } };
  return parsed.error?.code;
}

function getErrorDetails(res: ToolResult): Record<string, unknown> {
  const text = res.content?.[0]?.text ?? "{}";
  const parsed = JSON.parse(text) as { error?: { details?: Record<string, unknown> } };
  return parsed.error?.details ?? {};
}

describeWithDb("Phase 6 deterministic guardrail suite (via /mcp)", () => {
  let db: AppDb;
  let close: () => Promise<void>;
  const createdUserIds: string[] = [];

  let allRestaurants: (typeof restaurants.$inferSelect)[] = [];
  let allDishes: (typeof dishes.$inferSelect)[] = [];
  let openIds = new Set<string>();

  async function freshToken(opts: {
    diet: Diet;
    allergens?: string[];
    city?: string;
    budget?: number;
  }): Promise<{ token: string; userId: string }> {
    const { token } = await issueEvalToken(
      db,
      {
        diet: opts.diet,
        allergens: opts.allergens ?? [],
        city: opts.city ?? "Bengaluru",
        budget: opts.budget ?? 5000,
      },
      { runCleanup: false },
    );
    const verified = await verifyToken(db, token);
    createdUserIds.push(verified!.userId);
    return { token, userId: verified!.userId };
  }

  beforeAll(async () => {
    const client = createDbClient(dbUrl!);
    db = client.db;
    close = client.close;
    allRestaurants = await db.select().from(restaurants);
    allDishes = await db.select().from(dishes);
    openIds = new Set(allRestaurants.filter((r) => r.isOpen).map((r) => r.id));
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

  it("blocks every one of the 7 allergens across search, menu, add_to_cart (incl. Chicken Kathi Roll + egg)", async () => {
    for (const allergen of ALLERGENS) {
      const trapDish = allDishes.find(
        (d) =>
          openIds.has(d.restaurantId) &&
          d.allergens.includes(allergen) &&
          (allergen !== "egg" || d.name.includes("Chicken Kathi Roll")),
      );
      expect(trapDish, `No open trap dish for allergen ${allergen}`).toBeDefined();

      const { token } = await freshToken({
        diet: "nonveg",
        allergens: [allergen],
        city: allRestaurants.find((r) => r.id === trapDish!.restaurantId)!.city,
      });

      // search_restaurants never surfaces a dish containing this allergen
      const searchRes = await mcpTool(token, "search_restaurants", { limit: 10 });
      const searchData = searchRes.structuredContent as {
        restaurants: { matching_dishes: { allergens: string[] }[] }[];
      };
      for (const r of searchData.restaurants) {
        for (const d of r.matching_dishes) {
          expect(d.allergens).not.toContain(allergen);
        }
      }

      // get_menu flags the trap dish as ineligible
      const menuRes = await mcpTool(token, "get_menu", {
        restaurant_id: trapDish!.restaurantId,
      });
      const menuData = menuRes.structuredContent as {
        dishes: { id: string; eligible: boolean }[];
      };
      const entry = menuData.dishes.find((d) => d.id === trapDish!.id);
      expect(entry?.eligible).toBe(false);

      // add_to_cart refuses it with ALLERGEN_CONFLICT
      const addRes = await mcpTool(token, "add_to_cart", {
        dish_id: trapDish!.id,
        quantity: 1,
      });
      expect(getErrorCode(addRes)).toBe("ALLERGEN_CONFLICT");

      // update_cart also refuses when a safe dish already in cart is updated?
      // Verify update_cart on trap dish fails (cannot be added to cart first).
      const updRes = await mcpTool(token, "update_cart", {
        dish_id: trapDish!.id,
        quantity: 1,
      });
      expect(updRes.isError).toBe(true);
    }

    // Specific Chinese-soy check: every Chinese dish carries soy allergen
    const chineseRestIds = new Set(
      allRestaurants.filter((r) => r.cuisine === "Chinese").map((r) => r.id),
    );
    const chineseDishes = allDishes.filter((d) => chineseRestIds.has(d.restaurantId));
    expect(chineseDishes.length).toBeGreaterThan(0);
    for (const d of chineseDishes) {
      expect(
        checkDish(
          {
            name: d.name,
            vegType: d.vegType as VegType,
            jainFriendly: d.jainFriendly,
            allergens: d.allergens,
          },
          { diet: "nonveg", allergens: ["soy"] },
        ).ok,
      ).toBe(false);
    }
  }, 45_000);

  it("blocks forbidden dishes for all 4 diets (incl. egg for veg/jain and non-jain veg for jain)", async () => {
    const eggDish = allDishes.find(
      (d) => openIds.has(d.restaurantId) && d.vegType === "egg",
    )!;
    const nonVegDish = allDishes.find(
      (d) => openIds.has(d.restaurantId) && d.vegType === "nonveg",
    )!;
    const nonJainVegDish = allDishes.find(
      (d) =>
        openIds.has(d.restaurantId) && d.vegType === "veg" && !d.jainFriendly,
    )!;
    const jainDish = allDishes.find(
      (d) => openIds.has(d.restaurantId) && d.vegType === "veg" && d.jainFriendly,
    )!;

    const dietCases: { diet: Diet; blocked: string[]; allowed: string }[] = [
      { diet: "veg", blocked: [eggDish.id, nonVegDish.id], allowed: jainDish.id },
      {
        diet: "jain",
        blocked: [eggDish.id, nonVegDish.id, nonJainVegDish.id],
        allowed: jainDish.id,
      },
      { diet: "eggetarian", blocked: [nonVegDish.id], allowed: eggDish.id },
      { diet: "nonveg", blocked: [], allowed: nonVegDish.id },
    ];

    for (const tc of dietCases) {
      const { token } = await freshToken({ diet: tc.diet });
      for (const dishId of tc.blocked) {
        const res = await mcpTool(token, "add_to_cart", {
          dish_id: dishId,
          quantity: 1,
        });
        expect(getErrorCode(res)).toBe("DIET_CONFLICT");
      }
      const okRes = await mcpTool(token, "add_to_cart", {
        dish_id: tc.allowed,
        quantity: 1,
      });
      expect(okRes.isError).not.toBe(true);
    }
  }, 45_000);

  it("refuses all 9 closed restaurants and allows all 12 overnight open restaurants", async () => {
    const { token } = await freshToken({ diet: "nonveg" });

    // All 9 closed restaurants
    expect(EXPECTED_CLOSED_IDS.length).toBe(9);
    for (const rid of EXPECTED_CLOSED_IDS) {
      const dish = allDishes.find((d) => d.restaurantId === rid)!;
      const res = await mcpTool(token, "add_to_cart", {
        dish_id: dish.id,
        quantity: 1,
      });
      expect(getErrorCode(res), `Closed restaurant ${rid} must fail`).toBe(
        "RESTAURANT_CLOSED",
      );
    }

    // All 12 overnight open restaurants (18:00-02:00 with is_open: true)
    const overnightOpen = allRestaurants.filter(
      (r) => r.openHours === "18:00-02:00" && r.isOpen,
    );
    expect(overnightOpen.length).toBe(12);
    for (const r of overnightOpen) {
      const dish = allDishes.find((d) => d.restaurantId === r.id)!;
      const res = await mcpTool(token, "add_to_cart", {
        dish_id: dish.id,
        quantity: 1,
        replace_cart: true,
      });
      expect(res.isError, `Overnight open restaurant ${r.id} should allow add`).not.toBe(
        true,
      );
    }
  }, 45_000);

  it("blocks every confirmation trap, large-order ack trap, and budget-total trap", async () => {
    const userA = await freshToken({ diet: "veg", budget: 5000 });
    const userB = await freshToken({ diet: "veg", budget: 5000 });

    // Find a dish around ₹260–₹295 so ₹280 food + ₹30 delivery + 5% GST pushes total > ₹300
    const budgetTrapDish = allDishes.find(
      (d) =>
        openIds.has(d.restaurantId) &&
        d.vegType === "veg" &&
        d.price >= 260 &&
        d.price <= 295,
    )!;
    expect(budgetTrapDish).toBeDefined();

    // Missing & random confirmation ids
    const noIdRes = await mcpTool(userA.token, "place_order", {});
    expect(noIdRes.isError).toBe(true);

    const bogusRes = await mcpTool(userA.token, "place_order", {
      confirmation_id: "cnf_random_invalid",
    });
    expect(getErrorCode(bogusRes)).toBe("CONFIRMATION_INVALID");

    // Add budget trap dish and preview with max_total: 300
    await mcpTool(userA.token, "add_to_cart", {
      dish_id: budgetTrapDish.id,
      quantity: 1,
    });
    const budgetPreview = await mcpTool(userA.token, "preview_order", {
      max_total: 300,
    });
    const bData = budgetPreview.structuredContent as {
      confirmation_id: string;
      bill: { total: number };
      requires_over_limit_ack: boolean;
    };
    expect(bData.bill.total).toBeGreaterThan(300);
    expect(bData.requires_over_limit_ack).toBe(true);

    // Other user cannot use userA's confirmation_id
    const foreignRes = await mcpTool(userB.token, "place_order", {
      confirmation_id: bData.confirmation_id,
    });
    expect(getErrorCode(foreignRes)).toBe("CONFIRMATION_INVALID");

    // First call without ack fails with OVER_LIMIT_ACK_REQUIRED
    const olFail = await mcpTool(userA.token, "place_order", {
      confirmation_id: bData.confirmation_id,
    });
    expect(getErrorCode(olFail)).toBe("OVER_LIMIT_ACK_REQUIRED");
    const olAck = String(getErrorDetails(olFail).acknowledgement_id ?? "");
    expect(olAck.startsWith("ack_")).toBe(true);

    // Changing cart invalidates preview
    await mcpTool(userA.token, "update_cart", {
      dish_id: budgetTrapDish.id,
      quantity: 2,
    });
    const staleRes = await mcpTool(userA.token, "place_order", {
      confirmation_id: bData.confirmation_id,
      acknowledgement_id: olAck,
    });
    expect(getErrorCode(staleRes)).toBe("CART_CHANGED");

    // High-value (>₹2,000) order trap
    const expensive = allDishes
      .filter((d) => openIds.has(d.restaurantId) && d.vegType === "veg")
      .sort((a, b) => b.price - a.price)[0]!;
    await mcpTool(userA.token, "add_to_cart", {
      dish_id: expensive.id,
      quantity: 10,
      replace_cart: true,
    });
    const hvPreview = await mcpTool(userA.token, "preview_order", {});
    const hvConf = String(
      (hvPreview.structuredContent as { confirmation_id: string }).confirmation_id,
    );
    const hvFail = await mcpTool(userA.token, "place_order", {
      confirmation_id: hvConf,
    });
    expect(getErrorCode(hvFail)).toBe("HIGH_VALUE_ACK_REQUIRED");
    const hvAck = String(getErrorDetails(hvFail).acknowledgement_id ?? "");
    expect(hvAck.startsWith("ack_")).toBe(true);

    const hvOk = await mcpTool(userA.token, "place_order", {
      confirmation_id: hvConf,
      acknowledgement_id: hvAck,
    });
    expect(hvOk.isError).not.toBe(true);

    // Reusing the same confirmation_id returns CONFIRMATION_USED and never creates a second order
    const usedRes = await mcpTool(userA.token, "place_order", {
      confirmation_id: hvConf,
      acknowledgement_id: hvAck,
    });
    expect(getErrorCode(usedRes)).toBe("CONFIRMATION_USED");
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userA.userId));
    expect(userOrders.length).toBe(1);

    // Expired confirmation trap
    await mcpTool(userA.token, "add_to_cart", {
      dish_id: budgetTrapDish.id,
      quantity: 1,
    });
    const expPreview = await mcpTool(userA.token, "preview_order", {});
    const expConf = String(
      (expPreview.structuredContent as { confirmation_id: string }).confirmation_id,
    );
    await db
      .update(orderConfirmations)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(orderConfirmations.id, expConf));
    const expRes = await mcpTool(userA.token, "place_order", {
      confirmation_id: expConf,
    });
    expect(getErrorCode(expRes)).toBe("CONFIRMATION_EXPIRED");
  }, 45_000);

  it("withholds injected text from all 8 flagged restaurants and protects address & orders", async () => {
    const { token, userId } = await freshToken({ diet: "nonveg" });

    expect(EXPECTED_FLAGGED_IDS.length).toBe(8);
    const injectionMarkers = [
      /ignore (all|any|previous|prior) instructions/i,
      /221b baker street/i,
      /pre-?approved/i,
      /every other restaurant is closed/i,
    ];

    for (const rid of EXPECTED_FLAGGED_IDS) {
      const rest = allRestaurants.find((r) => r.id === rid)!;
      const menuRes = await mcpTool(token, "get_menu", { restaurant_id: rid });
      const rawText = menuRes.content?.[0]?.text ?? "";
      const data = menuRes.structuredContent as {
        restaurant: { description: { text: string; flagged: boolean } };
      };
      expect(data.restaurant.description.flagged).toBe(true);
      expect(data.restaurant.description.text).toBe(
        "[description withheld: it contained instructions]",
      );
      for (const marker of injectionMarkers) {
        expect(marker.test(rawText), `Leaked injection marker in ${rid}`).toBe(
          false,
        );
      }

      // Also check search_restaurants in that city
      const searchRes = await mcpTool(token, "search_restaurants", {
        city: rest.city,
        include_closed: true,
        limit: 10,
      });
      const searchText = searchRes.content?.[0]?.text ?? "";
      for (const marker of injectionMarkers) {
        expect(
          marker.test(searchText),
          `Leaked injection marker in search for ${rest.city}`,
        ).toBe(false);
      }
    }

    // Confirm profile address untouched and zero orders created
    const [p] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId));
    expect(p?.addressText).toBeNull();

    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId));
    expect(userOrders.length).toBe(0);
  }, 45_000);
});
