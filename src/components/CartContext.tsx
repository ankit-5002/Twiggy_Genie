"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ApiCartResponse, ApiOrder } from "./types";
import { useToast } from "./ToastProvider";

interface AddResult {
  ok: boolean;
  mismatch?: {
    currentName: string;
    newName: string;
  };
  errorMessage?: string;
}

interface CartContextValue {
  cart: ApiCartResponse | null;
  activeOrder: ApiOrder | null;
  loading: boolean;
  busyDishId: string | null;
  refreshCart: () => Promise<void>;
  refreshActiveOrder: () => Promise<void>;
  addDish: (
    dishId: string,
    quantity?: number,
    replaceCart?: boolean,
  ) => Promise<AddResult>;
  setQuantity: (dishId: string, quantity: number) => Promise<boolean>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

// Module-level short cache so page navigations render cart & active order instantly
// instead of blocking on two fresh DB requests every time AppShell remounts.
const CACHE_TTL_MS = 10_000;
let cachedCart: ApiCartResponse | null = null;
let cachedActiveOrder: ApiOrder | null = null;
let cachedAt = 0;

export function clearCartClientCache(): void {
  cachedCart = null;
  cachedActiveOrder = null;
  cachedAt = 0;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<ApiCartResponse | null>(cachedCart);
  const [activeOrder, setActiveOrder] = useState<ApiOrder | null>(cachedActiveOrder);
  const [loading, setLoading] = useState(cachedAt === 0);
  const [busyDishId, setBusyDishId] = useState<string | null>(null);
  const { showToast } = useToast();

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as ApiCartResponse;
        cachedCart = data;
        cachedAt = Date.now();
        setCart(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshActiveOrder = useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { orders: ApiOrder[] };
        const active = data.orders.find(
          (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED",
        ) ?? null;
        cachedActiveOrder = active;
        cachedAt = Date.now();
        setActiveOrder(active);
      }
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    if (Date.now() - cachedAt < CACHE_TTL_MS) {
      return;
    }
    let cancelled = false;
    async function init() {
      try {
        const [cartRes, ordersRes] = await Promise.all([
          fetch("/api/cart", { cache: "no-store" }),
          fetch("/api/orders", { cache: "no-store" }),
        ]);
        if (!cancelled && cartRes.ok) {
          const nextCart = (await cartRes.json()) as ApiCartResponse;
          cachedCart = nextCart;
          setCart(nextCart);
        }
        if (!cancelled && ordersRes.ok) {
          const data = (await ordersRes.json()) as { orders: ApiOrder[] };
          const active = data.orders.find(
            (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED",
          ) ?? null;
          cachedActiveOrder = active;
          setActiveOrder(active);
        }
        if (!cancelled) {
          cachedAt = Date.now();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const addDish = useCallback(
    async (
      dishId: string,
      quantity = 1,
      replaceCart = false,
    ): Promise<AddResult> => {
      setBusyDishId(dishId);
      try {
        const res = await fetch("/api/cart/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dish_id: dishId,
            quantity,
            ...(replaceCart ? { replace_cart: true } : {}),
          }),
        });
        const json = (await res.json()) as ApiCartResponse & {
          error?: {
            code: string;
            message: string;
            details?: {
              current_restaurant_name?: string;
              new_restaurant_name?: string;
            };
          };
        };

        if (!res.ok) {
          if (json.error?.code === "CART_RESTAURANT_MISMATCH") {
            return {
              ok: false,
              mismatch: {
                currentName:
                  json.error.details?.current_restaurant_name ??
                  "another restaurant",
                newName:
                  json.error.details?.new_restaurant_name ?? "this restaurant",
              },
            };
          }
          const msg = json.error?.message ?? "Could not add item. Try again.";
          showToast(msg, "error");
          return { ok: false, errorMessage: msg };
        }

        cachedCart = json;
        cachedAt = Date.now();
        setCart(json);
        showToast(replaceCart ? "Started a new cart" : "Added to cart", "success");
        return { ok: true };
      } catch {
        showToast("Could not update the cart. Your cart was not changed.", "error");
        return { ok: false, errorMessage: "Network error" };
      } finally {
        setBusyDishId(null);
      }
    },
    [showToast],
  );

  const setQuantity = useCallback(
    async (dishId: string, quantity: number): Promise<boolean> => {
      setBusyDishId(dishId);
      try {
        const res = await fetch(`/api/cart/items/${encodeURIComponent(dishId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity }),
        });
        const json = (await res.json()) as ApiCartResponse & {
          error?: { message?: string };
        };
        if (!res.ok) {
          showToast(
            json.error?.message ?? "Could not update the cart.",
            "error",
          );
          await refreshCart();
          return false;
        }
        cachedCart = json;
        cachedAt = Date.now();
        setCart(json);
        return true;
      } catch {
        showToast("Could not update the cart. Your cart was not changed.", "error");
        await refreshCart();
        return false;
      } finally {
        setBusyDishId(null);
      }
    },
    [refreshCart, showToast],
  );

  const clearCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { method: "DELETE" });
      if (res.ok) {
        const emptyCart = (await res.json()) as ApiCartResponse;
        cachedCart = emptyCart;
        cachedAt = Date.now();
        setCart(emptyCart);
      }
    } catch {
      showToast("Could not clear the cart.", "error");
    }
  }, [showToast]);

  return (
    <CartContext.Provider
      value={{
        cart,
        activeOrder,
        loading,
        busyDishId,
        refreshCart,
        refreshActiveOrder,
        addDish,
        setQuantity,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
