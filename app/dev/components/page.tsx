"use client";

import React, { useState } from "react";
import {
  BillSummary,
  CoverBlock,
  EmptyState,
  QuantityStepper,
  SkeletonCard,
  SpiceDots,
  StatusTimeline,
  VegMark,
} from "@/components/primitives";
import { DishRow, RestaurantCard } from "@/components/Cards";

export default function DevComponentsPage() {
  const [qty, setQty] = useState(2);

  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-10">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--brand)]">
          Hidden Dev Preview
        </p>
        <h1 className="text-2xl font-bold text-[var(--ink)]">
          Twiggy UI Components
        </h1>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Veg marks &amp; spice dots</h2>
        <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-[var(--line)] p-4">
          <VegMark type="veg" />
          <VegMark type="egg" />
          <VegMark type="nonveg" />
          <SpiceDots level={0} />
          <SpiceDots level={2} />
          <SpiceDots level={5} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Quantity stepper</h2>
        <QuantityStepper
          quantity={qty}
          itemName="Paneer Tikka"
          onDecrement={() => setQty((q) => Math.max(1, q - 1))}
          onIncrement={() => setQty((q) => Math.min(20, q + 1))}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Restaurant cards</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <RestaurantCard
            restaurant={{
              id: "R001",
              name: "Chaat Hub 1",
              city: "Bengaluru",
              cuisine: "South Indian",
              rating: 4.7,
              price_band: 2,
              open_hours: "10:00-23:00",
              is_open: true,
              distance_km: 2.1,
              eta_minutes: 24,
              description: { text: "", untrusted: true, flagged: false },
              matching_dishes: [],
            }}
          />
          <RestaurantCard
            restaurant={{
              id: "R013",
              name: "Closed Kitchen",
              city: "Mumbai",
              cuisine: "Chinese",
              rating: 4.2,
              price_band: 3,
              open_hours: "10:00-23:00",
              is_open: false,
              distance_km: 3.4,
              eta_minutes: 32,
              description: { text: "", untrusted: true, flagged: false },
              matching_dishes: [],
            }}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Dish rows (safe, in cart, blocked)</h2>
        <div className="rounded-2xl border border-[var(--line)] px-4">
          <DishRow
            restaurantId="R001"
            dish={{
              id: "D0001",
              name: "Masala Dosa (Regular)",
              base_name: "Masala Dosa",
              variant: "Regular",
              category: "Breakfast",
              veg_type: "veg",
              jain_friendly: false,
              spice_level: 2,
              allergens: [],
              price: 180,
              prep_minutes: 10,
              eta_minutes: 20,
              rating: 4.5,
              eligible: true,
            }}
            onAdd={() => {}}
            onUpdateQty={() => {}}
          />
          <DishRow
            restaurantId="R001"
            quantityInCart={qty}
            dish={{
              id: "D0002",
              name: "Paneer Tikka",
              base_name: "Paneer Tikka",
              variant: null,
              category: "Starters",
              veg_type: "veg",
              jain_friendly: false,
              spice_level: 4,
              allergens: ["dairy"],
              price: 250,
              prep_minutes: 15,
              eta_minutes: 25,
              rating: 4.8,
              eligible: true,
            }}
            onAdd={() => {}}
            onUpdateQty={(_, q) => setQty(Math.max(1, q))}
          />
          <DishRow
            restaurantId="R001"
            dish={{
              id: "D0003",
              name: "Peanut Chikki",
              base_name: "Peanut Chikki",
              variant: null,
              category: "Desserts",
              veg_type: "veg",
              jain_friendly: true,
              spice_level: 0,
              allergens: ["peanut"],
              price: 90,
              prep_minutes: 5,
              eta_minutes: 15,
              rating: 4.1,
              eligible: false,
              blocked_reasons: ["Contains peanut"],
            }}
            onAdd={() => {}}
            onUpdateQty={() => {}}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Bill summary &amp; Cover block</h2>
        <BillSummary subtotal={280} deliveryCharge={30} tax={14} total={324} estimated />
        <CoverBlock id="R005" cuisine="Biryani" ratio="square" />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Status timeline</h2>
        <StatusTimeline
          status="PREPARING"
          history={[
            { status: "ACCEPTED", at: "2026-12-24T12:00:15.000Z" },
            { status: "PREPARING", at: "2026-12-24T12:00:45.000Z" },
          ]}
        />
        <StatusTimeline
          status="CANCELLED"
          history={[{ status: "CANCELLED", at: "2026-12-24T12:01:00.000Z" }]}
        />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <EmptyState title="Your cart is empty" actionLabel="Browse restaurants" actionHref="/home" />
        <SkeletonCard />
      </section>
    </div>
  );
}
