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

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<ApiCartResponse | null>(null);
  const [activeOrder, setActiveOrder] = useState<ApiOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyDishId, setBusyDishId] = useState<string | null>(null);
  const { showToast } = useToast();

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as ApiCartResponse;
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
        );
        setActiveOrder(active ?? null);
      }
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [cartRes, ordersRes] = await Promise.all([
          fetch("/api/cart", { cache: "no-store" }),
          fetch("/api/orders", { cache: "no-store" }),
        ]);
        if (!cancelled && cartRes.ok) {
          setCart((await cartRes.json()) as ApiCartResponse);
        }
        if (!cancelled && ordersRes.ok) {
          const data = (await ordersRes.json()) as { orders: ApiOrder[] };
          const active = data.orders.find(
            (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED",
          );
          setActiveOrder(active ?? null);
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
        setCart((await res.json()) as ApiCartResponse);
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
