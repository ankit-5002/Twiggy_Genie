import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient, type AppDb } from "@/db/client";
import { dishes, groupOrders, orders, restaurants, user } from "@/db/schema";
import {
  checkoutGroupToCart,
  createGroupOrder,
  createGroupOrderFromCart,
  getGroupView,
  joinGroupAsGuest,
  removeGroupItem,
  setGroupItemQuantity,
  setGroupLocked,
} from "@/services/groups";
import { addToCart } from "@/services/cart";
import { placeOrder, previewOrder } from "@/services/orders";
import { saveProfile } from "@/services/profile";

dotenv.config({ path: ".env.local" });
dotenv.config();

const dbUrl = process.env.DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb("Phase 9 group orders (Journey J6 on real Neon)", () => {
  let db: AppDb;
  let close: () => Promise<void>;

  beforeAll(() => {
    const client = createDbClient(dbUrl!);
    db = client.db;
    close = client.close;
  });

  afterAll(async () => {
    await close();
  });

  it(
    "enforces per-member diet rules (veg host + nonveg guest + veg guest), lock, guest isolation, and group checkout",
    async () => {
      const hostId = `grp-test-${randomUUID()}`;
      let createdGroupId: string | null = null;
      let createdOrderId: string | null = null;

      try {
        await db.insert(user).values({
          id: hostId,
          name: "Host Veg",
          email: `${hostId}@example.com`,
          emailVerified: true,
          isEval: true,
        });
        await saveProfile(db, hostId, {
          city: "Bengaluru",
          diet: "veg",
          allergens: [],
          budgetDefault: 2000,
        });

        const openRests = await db
          .select()
          .from(restaurants)
          .where(and(eq(restaurants.city, "Bengaluru"), eq(restaurants.isOpen, true)));

        let chosenRestId: string | null = null;
        let vegDishId: string | null = null;
        let nonvegDishId: string | null = null;

        for (const r of openRests) {
          const rDishes = await db
            .select()
            .from(dishes)
            .where(eq(dishes.restaurantId, r.id));
          const v = rDishes.find((d) => d.vegType === "veg" && d.allergens.length === 0);
          const nv = rDishes.find((d) => d.vegType === "nonveg");
          if (v && nv) {
            chosenRestId = r.id;
            vegDishId = v.id;
            nonvegDishId = nv.id;
            break;
          }
        }
        expect(chosenRestId).toBeTruthy();
        expect(vegDishId).toBeTruthy();
        expect(nonvegDishId).toBeTruthy();

        const created = await createGroupOrder(db, hostId, "Host Veg", chosenRestId!);
        createdGroupId = created.group_id;

        const vegGuest = await joinGroupAsGuest(db, created.token, {
          displayName: "Veg Friend",
          diet: "veg",
          allergens: [],
        });
        const nvGuest = await joinGroupAsGuest(db, created.token, {
          displayName: "NonVeg Friend",
          diet: "nonveg",
          allergens: [],
        });

        // Veg guest CANNOT add non-veg dish
        await expect(
          setGroupItemQuantity(
            db,
            created.token,
            { guestSecret: vegGuest.guest_secret },
            { dishId: nonvegDishId!, quantity: 1, mode: "add" },
          ),
        ).rejects.toMatchObject({ code: "DIET_CONFLICT" });

        // Veg guest adds veg dish -> OK
        await setGroupItemQuantity(
          db,
          created.token,
          { guestSecret: vegGuest.guest_secret },
          { dishId: vegDishId!, quantity: 1, mode: "add" },
        );

        // Non-veg guest CAN add non-veg dish EVEN THOUGH host is vegetarian!
        await setGroupItemQuantity(
          db,
          created.token,
          { guestSecret: nvGuest.guest_secret },
          { dishId: nonvegDishId!, quantity: 1, mode: "add" },
        );

        // Foreign guest CANNOT delete veg guest's item
        const view = await getGroupView(db, created.token, { hostUserId: hostId });
        const vegItemId = view.members
          .find((m) => m.id === vegGuest.member_id)
          ?.items[0]?.id;
        expect(vegItemId).toBeTruthy();

        await expect(
          removeGroupItem(
            db,
            created.token,
            { guestSecret: nvGuest.guest_secret },
            vegItemId!,
          ),
        ).rejects.toMatchObject({ code: "FORBIDDEN" });

        // Host locks -> additions blocked
        await setGroupLocked(db, hostId, created.token, true);
        await expect(
          setGroupItemQuantity(
            db,
            created.token,
            { guestSecret: vegGuest.guest_secret },
            { dishId: vegDishId!, quantity: 1, mode: "add" },
          ),
        ).rejects.toMatchObject({ code: "GROUP_LOCKED" });

        // Host checks out group -> cart -> preview -> place order (preserving member names & diets!)
        await checkoutGroupToCart(db, hostId, created.token);
        const preview = await previewOrder(db, hostId);
        expect(preview.lines.length).toBe(2);
        expect(preview.lines.some((l) => l.member_name === "Veg Friend")).toBe(true);
        expect(preview.lines.some((l) => l.member_name === "NonVeg Friend")).toBe(true);

        const order = await placeOrder(db, hostId, {
          confirmationId: preview.confirmation_id,
        });
        createdOrderId = order.id;
        expect(order.items.length).toBe(2);
        expect(order.items.some((i) => i.member_name === "NonVeg Friend")).toBe(true);

        const afterView = await getGroupView(db, created.token, { hostUserId: hostId });
        expect(afterView.status).toBe("ordered");
        expect(afterView.order_id).toBe(order.id);

        // Also test Genie helper: createGroupOrderFromCart copies host's cart items into new group link
        await addToCart(db, hostId, { dishId: vegDishId!, quantity: 2 });
        const fromCart = await createGroupOrderFromCart(db, hostId, "Host Veg");
        expect(fromCart.restaurant_id).toBe(chosenRestId);
        expect(fromCart.copied_item_count).toBe(2);
        const copiedView = await getGroupView(db, fromCart.token, { hostUserId: hostId });
        expect(copiedView.item_count).toBe(2);
        await db.delete(groupOrders).where(eq(groupOrders.id, fromCart.group_id));
      } finally {
        if (createdGroupId) {
          await db.delete(groupOrders).where(eq(groupOrders.id, createdGroupId));
        }
        if (createdOrderId) {
          await db.delete(orders).where(eq(orders.id, createdOrderId));
        }
        await db.delete(user).where(eq(user.id, hostId));
      }
    },
    45_000,
  );
});
