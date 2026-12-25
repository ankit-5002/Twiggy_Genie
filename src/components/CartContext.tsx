"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { computeBill } from "@/domain/pricing";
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

// Module-level short cache + in-flight deduplication so page navigations and
// React StrictMode double-effects never fire duplicate DB calls.
const CART_CACHE_TTL_MS = 10_000;
const ORDERS_CACHE_TTL_MS = 30_000;
let cachedCart: ApiCartResponse | null = null;
let cachedActiveOrder: ApiOrder | null = null;
let cartCachedAt = 0;
let ordersCachedAt = 0;
let inflightCart: Promise<ApiCartResponse | null> | null = null;
let inflightOrders: Promise<ApiOrder | null> | null = null;

export function clearCartClientCache(): void {
  cachedCart = null;
  cachedActiveOrder = null;
  cartCachedAt = 0;
  ordersCachedAt = 0;
  inflightCart = null;
  inflightOrders = null;
}

function fetchCartOnce(): Promise<ApiCartResponse | null> {
  if (inflightCart) return inflightCart;
  inflightCart = (async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (!res.ok) return null;
      const data = (await res.json()) as ApiCartResponse;
      cachedCart = data;
      cartCachedAt = Date.now();
      return data;
    } finally {
      inflightCart = null;
    }
  })();
  return inflightCart;
}

function fetchActiveOrderOnce(): Promise<ApiOrder | null> {
  if (inflightOrders) return inflightOrders;
  inflightOrders = (async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) return null;
      const data = (await res.json()) as { orders: ApiOrder[] };
      const active =
        data.orders.find(
          (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED",
        ) ?? null;
      cachedActiveOrder = active;
      ordersCachedAt = Date.now();
      return active;
    } catch {
      return null;
    } finally {
      inflightOrders = null;
    }
  })();
  return inflightOrders;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<ApiCartResponse | null>(cachedCart);
  const [activeOrder, setActiveOrder] = useState<ApiOrder | null>(cachedActiveOrder);
  const [loading, setLoading] = useState(cartCachedAt === 0);
  const [busyDishId, setBusyDishId] = useState<string | null>(null);
  const { showToast } = useToast();

  const refreshCart = useCallback(async () => {
    try {
      const data = await fetchCartOnce();
      if (data) setCart(data);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshActiveOrder = useCallback(async () => {
    const active = await fetchActiveOrderOnce();
    setActiveOrder(active);
  }, []);

  useEffect(() => {
    const now = Date.now();
    const needCart = now - cartCachedAt >= CART_CACHE_TTL_MS;
    const needOrders = now - ordersCachedAt >= ORDERS_CACHE_TTL_MS;
    if (!needCart && !needOrders) {
      return;
    }
    let cancelled = false;
    async function init() {
      try {
        const tasks: Promise<void>[] = [];
        if (needCart) {
          tasks.push(
            fetchCartOnce().then((nextCart) => {
              if (!cancelled && nextCart) setCart(nextCart);
            }),
          );
        }
        if (needOrders) {
          tasks.push(
            fetchActiveOrderOnce().then((active) => {
              if (!cancelled) setActiveOrder(active);
            }),
          );
        }
        await Promise.all(tasks);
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
        cartCachedAt = Date.now();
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
      // Optimistically update UI so +/- clicks feel instantaneous.
      const prevCart = cachedCart;
      if (prevCart) {
        const nextLines =
          quantity <= 0
            ? prevCart.lines.filter((l) => l.dish_id !== dishId)
            : prevCart.lines.map((l) =>
                l.dish_id === dishId
                  ? { ...l, quantity, line_total: l.unit_price * quantity }
                  : l,
              );
        const optimisticBill = computeBill(
          nextLines.map((l) => ({
            unitPrice: l.unit_price,
            quantity: l.quantity,
          })),
          undefined,
          { maxTotal: prevCart.bill.limitAmount },
        );
        const optimistic: ApiCartResponse = {
          ...prevCart,
          restaurant: nextLines.length > 0 ? prevCart.restaurant : null,
          lines: nextLines,
          bill: optimisticBill,
        };
        cachedCart = optimistic;
        setCart(optimistic);
      }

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
          if (prevCart) {
            cachedCart = prevCart;
            setCart(prevCart);
          }
          showToast(
            json.error?.message ?? "Could not update the cart.",
            "error",
          );
          await refreshCart();
          return false;
        }
        cachedCart = json;
        cartCachedAt = Date.now();
        setCart(json);
        return true;
      } catch {
        if (prevCart) {
          cachedCart = prevCart;
          setCart(prevCart);
        }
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
        cartCachedAt = Date.now();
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
