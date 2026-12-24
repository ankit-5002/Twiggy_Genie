"use client";

import React from "react";
import { CartPanel } from "./Cards";
import { useCart } from "./CartContext";

export function CartPageClient() {
  const { cart, busyDishId, setQuantity } = useCart();
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-bold text-[var(--ink)]">Your cart</h1>
      <CartPanel
        cart={cart}
        busyDishId={busyDishId}
        onUpdateQty={(dishId, qty) => void setQuantity(dishId, qty)}
        showHeading={false}
      />
    </div>
  );
}
