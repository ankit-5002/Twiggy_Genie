"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  Home,
  LogOut,
  MapPin,
  Plug,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Timer,
  User,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { formatMinutes, formatOrderStatus, formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CartProvider, clearCartClientCache, useCart } from "./CartContext";
import { CartPanel } from "./Cards";
import { Modal } from "./primitives";
import { ToastProvider } from "./ToastProvider";

function ShellInner({
  cityLabel,
  userName,
  showCartPanel = false,
  hideFooter = false,
  lockViewport = false,
  children,
}: {
  cityLabel: string;
  userName: string;
  showCartPanel?: boolean;
  hideFooter?: boolean;
  lockViewport?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { cart, activeOrder, busyDishId, setQuantity } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [searchText, setSearchText] = useState("");
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  function handleMenuEnter() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMenuOpen(true);
  }

  function handleMenuLeave() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setMenuOpen(false);
      closeTimerRef.current = null;
    }, 120);
  }

  const itemCount =
    cart?.lines.reduce((sum, l) => sum + l.quantity, 0) ?? 0;

  async function handleLogout() {
    setLoggingOut(true);
    try {
      clearCartClientCache();
      await authClient.signOut();
      setLogoutOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchText.trim();
    router.push(q ? `/home?q=${encodeURIComponent(q)}` : "/home");
  }

  const tabs = [
    { href: "/home", label: "Home", icon: Home },
    { href: "/genie", label: "Genie", icon: Sparkles },
    { href: "/cart", label: "Cart", icon: ShoppingBag, count: itemCount },
    { href: "/orders", label: "Orders", icon: Receipt },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col bg-[var(--surface-page)] pb-24 lg:pb-0",
        lockViewport && "lg:h-dvh lg:overflow-hidden",
      )}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 md:px-6 lg:h-[72px]">
          <div className="flex min-w-0 items-center gap-3 shrink-0">
            <Link
              href="/home"
              className="flex items-center gap-2 rounded-md"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand)] text-white">
                <MapPin className="h-5 w-5 fill-current text-white" />
              </span>
              <span className="text-xl font-bold tracking-tight text-[var(--ink)]">
                Twiggy
              </span>
            </Link>
            <Link
              href="/profile"
              className="inline-flex h-9 max-w-[160px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface-warm)] px-3.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)]"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
              <span className="truncate">{cityLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
            </Link>
          </div>

          {/* Desktop centered pill search */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden flex-1 max-w-md items-center md:flex"
          >
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={`Search dishes, cuisines, or ${cityLabel} spots`}
                aria-label="Search dishes or restaurants"
                className="h-10 w-full rounded-full border border-[var(--line)] bg-[var(--surface-warm)] pl-10 pr-4 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand)] focus:bg-[var(--surface)]"
              />
            </div>
          </form>

          {/* Desktop actions */}
          <nav className="hidden items-center gap-3 lg:flex shrink-0">
            <Link
              href="/genie"
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors",
                pathname.startsWith("/genie")
                  ? "bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                  : "text-[var(--ink)] hover:text-[var(--brand-cta)]",
              )}
            >
              <Sparkles className="h-4 w-4 text-[var(--brand)]" />
              Genie
            </Link>
            <Link
              href="/cart"
              className="relative inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold text-[var(--ink)] hover:text-[var(--brand-cta)]"
              aria-label={`Cart with ${itemCount} items`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Cart</span>
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--rating-green)] px-1.5 font-mono text-xs font-semibold tabular-nums text-white">
                {itemCount}
              </span>
            </Link>

            <div
              className="relative"
              onMouseEnter={handleMenuEnter}
              onMouseLeave={handleMenuLeave}
            >
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface-warm)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)]"
              >
                <User className="h-4 w-4 text-[var(--ink-muted)]" />
                <span className="max-w-[110px] truncate">{userName}</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-150",
                    menuOpen && "rotate-180",
                  )}
                />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full z-40 pt-2">
                  <div
                    className="w-48 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] py-1"
                    style={{ boxShadow: "var(--shadow-float)" }}
                  >
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--ink)] hover:bg-[var(--surface-warm)]"
                  >
                    <User className="h-4 w-4 text-[var(--ink-muted)]" />
                    Profile
                  </Link>
                  <Link
                    href="/connect"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--ink)] hover:bg-[var(--surface-warm)]"
                  >
                    <Plug className="h-4 w-4 text-[var(--ink-muted)]" />
                    Connect assistant
                  </Link>
                  <Link
                    href="/orders"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--ink)] hover:bg-[var(--surface-warm)]"
                  >
                    <Receipt className="h-4 w-4 text-[var(--ink-muted)]" />
                    Orders
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setLogoutOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-[var(--line)] px-4 py-2.5 text-left text-sm text-[var(--error)] hover:bg-[var(--error-tint)]"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Phone Cart icon */}
          <Link
            href="/cart"
            aria-label={`Cart with ${itemCount} items`}
            className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-[var(--surface-warm)] lg:hidden"
          >
            <ShoppingBag className="h-5 w-5 text-[var(--ink)]" />
            {itemCount > 0 && (
              <span className="absolute right-1 top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--brand)] px-1 text-xs font-semibold tabular-nums text-white">
                {itemCount}
              </span>
            )}
          </Link>
        </div>

        {/* Active Order Bar (desktop) */}
        {activeOrder && (
          <Link
            href={`/orders/${activeOrder.id}`}
            className="hidden h-10 items-center justify-center gap-2 border-t border-[var(--line)] bg-[var(--brand-tint)] px-4 text-xs font-medium text-[var(--ink)] lg:flex"
          >
            <span className="h-2 w-2 rounded-full bg-[var(--brand)] animate-status-pulse" />
            <span className="font-mono">{activeOrder.display_number}</span>
            <span>·</span>
            <span>{formatOrderStatus(activeOrder.status)}</span>
            {activeOrder.minutes_remaining > 0 && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Timer className="h-3.5 w-3.5 shrink-0" />
                  <span>{formatMinutes(activeOrder.minutes_remaining)}</span>
                </span>
              </>
            )}
          </Link>
        )}
      </header>

      {/* Main Content */}
      <div
        className={cn(
          "mx-auto w-full max-w-[1280px] flex-1 px-4 pt-6 pb-10 md:px-6",
          lockViewport && "lg:min-h-0 lg:overflow-hidden lg:py-4",
        )}
      >
        {showCartPanel ? (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-8">
            <main className="min-w-0">{children}</main>
            <aside className="hidden lg:block">
              <div className="sticky top-24 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <CartPanel
                  cart={cart}
                  busyDishId={busyDishId}
                  onUpdateQty={(dishId, qty) => {
                    void setQuantity(dishId, qty);
                  }}
                />
              </div>
            </aside>
          </div>
        ) : (
          <main
            className={cn(
              "min-w-0",
              lockViewport && "lg:h-full lg:min-h-0",
            )}
          >
            {children}
          </main>
        )}
      </div>

      {/* Warm Editorial Footer */}
      {!hideFooter && (
        <footer className="hidden border-t border-[var(--line)] bg-[var(--surface-warm)]/60 lg:block">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-6 py-4 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--ink)]">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--brand)] text-white">
                <MapPin className="h-3.5 w-3.5 fill-current" />
              </span>
              <span className="font-bold">Twiggy</span>
              <span className="font-normal text-[var(--ink-muted)]">· {cityLabel}</span>
            </span>
            <span>Delivering safely across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai &amp; Pune</span>
          </div>
        </footer>
      )}

      {/* Phone Active Order Bar */}
      {activeOrder && (
        <Link
          href={`/orders/${activeOrder.id}`}
          className="fixed bottom-14 left-0 right-0 z-20 flex h-10 items-center justify-between border-t border-[var(--line)] bg-[var(--brand-tint)] px-4 text-xs font-medium text-[var(--ink)] lg:hidden"
        >
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--brand)] animate-status-pulse" />
            <span className="font-mono">{activeOrder.display_number}</span>
            <span>·</span>
            <span>{formatOrderStatus(activeOrder.status)}</span>
          </span>
          {activeOrder.minutes_remaining > 0 && (
            <span className="inline-flex items-center gap-1">
              <Timer className="h-3.5 w-3.5 shrink-0" />
              <span>{formatMinutes(activeOrder.minutes_remaining)}</span>
            </span>
          )}
        </Link>
      )}

      {/* Phone Bottom Cart Bar on Home/Menu when items exist */}
      {showCartPanel && itemCount > 0 && !activeOrder && (
        <Link
          href="/cart"
          className="fixed bottom-16 left-4 right-4 z-20 flex h-12 items-center justify-between rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white lg:hidden"
          style={{ boxShadow: "var(--shadow-float)" }}
        >
          <span>
            {itemCount} {itemCount === 1 ? "item" : "items"} ·{" "}
            {formatRupees(cart?.bill.total ?? 0)}
          </span>
          <span>View cart →</span>
        </Link>
      )}

      {/* Phone Bottom Tab Bar */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--line)] bg-[var(--surface)] lg:hidden"
      >
        <div className="grid h-14 grid-cols-5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 text-xs font-medium",
                  active ? "text-[var(--brand)]" : "text-[var(--ink-muted)]",
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <Modal
        open={logoutOpen}
        title="Log out of Twiggy?"
        onClose={() => {
          if (!loggingOut) setLogoutOpen(false);
        }}
      >
        <p className="text-sm text-[var(--ink-muted)]">
          You&apos;ll need to sign in again to place orders, track deliveries, or
          chat with Genie.
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => setLogoutOpen(false)}
            className="h-10 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="h-10 rounded-xl bg-[var(--error)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {loggingOut ? "Logging out..." : "Yes, log out"}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export function AppShell({
  cityLabel,
  userName,
  showCartPanel = false,
  hideFooter = false,
  lockViewport = false,
  children,
}: {
  cityLabel: string;
  userName: string;
  showCartPanel?: boolean;
  hideFooter?: boolean;
  lockViewport?: boolean;
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <CartProvider>
        <ShellInner
          cityLabel={cityLabel}
          userName={userName}
          showCartPanel={showCartPanel}
          hideFooter={hideFooter}
          lockViewport={lockViewport}
        >
          {children}
        </ShellInner>
      </CartProvider>
    </ToastProvider>
  );
}
