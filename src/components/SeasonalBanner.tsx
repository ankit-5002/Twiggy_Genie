"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Sparkles, Timer } from "lucide-react";
import { cn } from "@/lib/utils";

interface SeasonalTheme {
  id: string;
  badge: string;
  celebrationTitle: string;
  celebrationSubtitle: (city: string, dietLabel: string) => string;
  thirdBadge: string;
  thirdTitle: string;
  thirdSubtitle: (city: string, dietLabel: string) => string;
  celebrationImg: string;
  thirdImg: string;
}

function getSeasonalTheme(now: Date): SeasonalTheme {
  const month = now.getMonth() + 1;
  const day = now.getDate();

  if (month === 12 && day >= 20 && day <= 26) {
    return {
      id: "christmas",
      badge: "Christmas Special",
      celebrationTitle: "Merry Christmas Feast",
      celebrationSubtitle: (city, dietLabel) =>
        `Warm desserts and festive ${dietLabel} favourites delivered fresh across ${city}.`,
      thirdBadge: "New Year Preview",
      thirdTitle: "Ring in the New Year",
      thirdSubtitle: (city, dietLabel) =>
        `Pre-plan your ${dietLabel} party feast in ${city} — allergen-checked and fast.`,
      celebrationImg: "/images/food/dishes/rasmalai-2.jpg",
      thirdImg: "/images/food/biryani.jpg",
    };
  }

  if ((month === 12 && day >= 27) || (month === 1 && day <= 5)) {
    return {
      id: "new-year",
      badge: "New Year Special",
      celebrationTitle: "Cheers to Delicious Beginnings",
      celebrationSubtitle: (city, dietLabel) =>
        `Start the year right with safe, fresh ${dietLabel} picks across ${city}.`,
      thirdBadge: "Fast Delivery",
      thirdTitle: "Craving something under 30 min?",
      thirdSubtitle: (city) =>
        `Skip the wait — fast, allergen-safe kitchens ready to deliver in ${city}.`,
      celebrationImg: "/images/food/biryani.jpg",
      thirdImg: "/images/food/dishes/masala-dosa-1.jpg",
    };
  }

  if (month === 1 && day >= 24 && day <= 28) {
    return {
      id: "republic-day",
      badge: "Republic Day",
      celebrationTitle: "Flavours Across India",
      celebrationSubtitle: (city, dietLabel) =>
        `North to South Indian ${dietLabel} classics delivered fresh across ${city}.`,
      thirdBadge: "Fast Delivery",
      thirdTitle: "Safe dining, under 30 min",
      thirdSubtitle: (city) =>
        `Every dish verified against your diet and allergies in ${city}.`,
      celebrationImg: "/images/food/dishes/veg-thali-coastal-2.jpg",
      thirdImg: "/images/food/biryani.jpg",
    };
  }

  if (month === 3) {
    return {
      id: "holi",
      badge: "Holi Special",
      celebrationTitle: "Colour Your Table",
      celebrationSubtitle: (city, dietLabel) =>
        `Sweet treats, chaats and vibrant ${dietLabel} specials delivered across ${city}.`,
      thirdBadge: "Group Orders",
      thirdTitle: "Order together with friends",
      thirdSubtitle: () =>
        `Share one link — everyone's diet and allergies stay safely checked.`,
      celebrationImg: "/images/food/dishes/pani-puri-1.jpg",
      thirdImg: "/images/food/dishes/rasmalai-2.jpg",
    };
  }

  if (month >= 10 && month <= 11) {
    return {
      id: "festive",
      badge: "Festive Special",
      celebrationTitle: "Festive Feasts, Zero Stress",
      celebrationSubtitle: (city, dietLabel) =>
        `Celebratory ${dietLabel} meals and mithai delivered right to your door in ${city}.`,
      thirdBadge: "Group Orders",
      thirdTitle: "Hosting family or friends?",
      thirdSubtitle: () =>
        `Create a group link in Genie — each guest stays safe for their own diet.`,
      celebrationImg: "/images/food/dishes/gulab-jamun-1.jpg",
      thirdImg: "/images/food/north-indian.jpg",
    };
  }

  if (month >= 6 && month <= 9) {
    return {
      id: "monsoon",
      badge: "Monsoon Special",
      celebrationTitle: "Cozy Rainy-Day Comfort",
      celebrationSubtitle: (city, dietLabel) =>
        `Hot ${dietLabel} snacks and crispy favourites delivered across ${city}.`,
      thirdBadge: "Fast Delivery",
      thirdTitle: "Hot food in under 30 min",
      thirdSubtitle: (city) =>
        `Hand-picked quick kitchens near you in ${city}.`,
      celebrationImg: "/images/food/street-food.jpg",
      thirdImg: "/images/food/dishes/masala-dosa-1.jpg",
    };
  }

  return {
    id: "everyday",
    badge: "Chef's Pick",
    celebrationTitle: "Chef-Curated Safe Dining",
    celebrationSubtitle: (city, dietLabel) =>
      `Every ${dietLabel} dish checked against your preferences across ${city}.`,
    thirdBadge: "Twiggy Genie",
    thirdTitle: "Order by just asking",
    thirdSubtitle: () =>
      `Chat in English or Hinglish, share a group link, or speak your craving.`,
    celebrationImg: "/images/food/north-indian.jpg",
    thirdImg: "/images/food/biryani.jpg",
  };
}

export interface SeasonalBannerProps {
  firstName: string;
  city: string;
  dietLabel: string;
  greetingLabel: string;
  mealPeriod: string;
  subtitleText: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  featuredDishImage: string;
  secondaryDishImage: string;
  cravingChips: readonly { label: string; cuisine: string }[];
  onSelectCuisine: (cuisine: string) => void;
  onSelectFast: () => void;
}

export function SeasonalBanner({
  firstName,
  city,
  dietLabel,
  greetingLabel,
  subtitleText,
  primaryCtaLabel,
  primaryCtaHref,
  featuredDishImage,
  cravingChips,
  onSelectCuisine,
  onSelectFast,
}: SeasonalBannerProps) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const theme = getSeasonalTheme(new Date());

  const slides = [
    {
      key: "genie-greeting",
      eyebrow: `${greetingLabel} · ${dietLabel}`,
      brandTag: "TWIGGY GENIE",
      title: `What sounds good today, ${firstName}?`,
      subtitle: subtitleText,
      ctaLabel: primaryCtaLabel,
      ctaHref: primaryCtaHref,
      showChips: true,
      image: featuredDishImage || "/images/food/north-indian.jpg",
      badge: theme.badge,
    },
    {
      key: "seasonal-celebration",
      eyebrow: `${theme.badge} · ${city}`,
      brandTag: "SEASONAL EDIT",
      title: theme.celebrationTitle,
      subtitle: theme.celebrationSubtitle(city, dietLabel),
      ctaLabel: "Explore top rated",
      ctaHref: "/home?minRating=4",
      showChips: false,
      image: theme.celebrationImg,
      badge: theme.badge,
    },
    {
      key: "upcoming-highlight",
      eyebrow: `${theme.thirdBadge} · ${city}`,
      brandTag: "SAFE & FAST",
      title: theme.thirdTitle,
      subtitle: theme.thirdSubtitle(city, dietLabel),
      ctaLabel: "Ask Genie",
      ctaHref: "/genie",
      showChips: false,
      image: theme.thirdImg,
      badge: theme.thirdBadge,
    },
  ];

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [paused, slides.length]);

  const current = slides[active] ?? slides[0]!;

  return (
    <section
      aria-label="Seasonal food highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative h-[300px] overflow-hidden rounded-3xl bg-[var(--ink)] text-white sm:h-[276px]"
      style={{ boxShadow: "var(--shadow-float)" }}
    >
      {/* Right-side full-bleed photos cross-fading smoothly into the dark canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[58%]"
      >
        {slides.map((s, idx) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={s.key}
            src={s.image}
            alt=""
            className={cn(
              "absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700",
              idx === active ? "opacity-45 md:opacity-90" : "opacity-0",
            )}
          />
        ))}
        {/* Horizontal melt gradient into dark espresso left panel */}
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--ink)] via-[var(--ink)]/75 to-transparent md:from-[var(--ink)] md:via-[var(--ink)]/45 md:to-transparent" />
        {/* Soft top/bottom vignette for editorial warmth */}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--ink)]/75 via-transparent to-[var(--ink)]/25" />
      </div>

      {/* Top-right seasonal pill badge */}
      <span className="pointer-events-none absolute right-5 top-5 z-20 hidden rounded-full bg-[var(--brand)] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white shadow-lg sm:inline-flex">
        {current.badge}
      </span>

      {/* Main Content (locked height so slides never jump) */}
      <div className="relative z-10 flex h-full flex-col justify-between px-6 py-6 sm:px-9 sm:py-7 md:px-11">
        <div className="max-w-2xl space-y-3">
          {/* Eyebrow + Brand tag */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3 py-1 font-medium text-white/90 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-[var(--brand)]" />
              {current.eyebrow}
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/80">
              {current.brandTag}
            </span>
          </div>

          {/* Headline + Subtitle */}
          <div className="space-y-1.5">
            <h2 className="truncate text-2xl font-extrabold leading-[1.15] tracking-tight text-white sm:text-3xl md:text-[32px]">
              {current.title}
            </h2>
            <p className="line-clamp-1 max-w-lg text-sm leading-relaxed text-white/75 sm:text-[15px]">
              {current.subtitle}
            </p>
          </div>

          {/* Single-line White Pill CTA + Outlined Chips */}
          <div className="flex flex-nowrap items-center gap-2 overflow-hidden pt-1">
            <Link
              href={current.ctaHref}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-white px-5 text-xs font-bold text-[var(--ink)] transition-transform hover:scale-[1.03] sm:h-10 sm:px-6 sm:text-sm"
            >
              {current.ctaLabel}
            </Link>

            {current.showChips && (
              <>
                {cravingChips.slice(0, 2).map((chip) => (
                  <button
                    key={chip.cuisine}
                    type="button"
                    onClick={() => onSelectCuisine(chip.cuisine)}
                    className="hidden h-9 shrink-0 items-center rounded-full border border-white/20 bg-white/5 px-3.5 text-xs font-medium text-white/90 backdrop-blur-sm transition-colors hover:border-white/45 hover:bg-white/10 sm:inline-flex sm:h-10 sm:px-4 sm:text-sm"
                  >
                    {chip.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onSelectFast}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3.5 text-xs font-medium text-white/90 backdrop-blur-sm transition-colors hover:border-white/45 hover:bg-white/10 sm:h-10 sm:px-4 sm:text-sm"
                >
                  <Timer className="h-3.5 w-3.5 shrink-0 text-white/80" />
                  <span>Under 30 min</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Bottom row: Dots left, Arrows right */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setActive(idx)}
                aria-label={`Show slide ${idx + 1}: ${s.title}`}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  idx === active ? "w-6 bg-white" : "w-1.5 bg-white/35 hover:bg-white/65",
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActive((prev) => (prev - 1 + slides.length) % slides.length)}
              aria-label="Previous highlight"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-[var(--ink)]/50 text-white backdrop-blur-sm transition-colors hover:bg-[var(--ink)]/80"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setActive((prev) => (prev + 1) % slides.length)}
              aria-label="Next highlight"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-[var(--ink)]/50 text-white backdrop-blur-sm transition-colors hover:bg-[var(--ink)]/80"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
