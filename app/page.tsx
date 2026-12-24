import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, Plug, ShieldCheck, Sparkles } from "lucide-react";
import { getServerSessionUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const user = await getServerSessionUser();
  if (user) {
    redirect("/home");
  }

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:px-6">
          <Link
            href="/"
            className="text-xl font-bold tracking-tight text-[var(--brand)]"
          >
            Twiggy
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex h-11 items-center px-3 text-sm font-semibold text-[var(--brand)] hover:underline"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-12 md:px-6 md:py-16">
        {/* Hero */}
        <section className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-tint)] px-3 py-1 text-xs font-medium text-[var(--brand)]">
              <Sparkles className="h-3.5 w-3.5" />
              Powered by MCP · Built for safe ordering
            </p>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[var(--ink)] md:text-4xl">
              Order food by just asking
            </h1>
            <p className="mt-3 max-w-lg text-base text-[var(--ink-muted)]">
              Browse menus or ask Genie in plain English or Hinglish. Your diet,
              allergies, budget, and confirmations are enforced in code—every time.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--brand)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
              >
                Get started
              </Link>
              <Link
                href="/genie"
                className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[var(--brand)] bg-[var(--surface)] px-6 text-base font-semibold text-[var(--brand)] transition-colors hover:bg-[var(--brand-tint)]"
              >
                Try Genie
              </Link>
            </div>
          </div>

          {/* Mock chat phone preview */}
          <div
            className="mx-auto w-full max-w-sm rounded-3xl border border-[var(--line)] bg-[var(--surface-warm)] p-4"
            style={{ boxShadow: "var(--shadow-float)" }}
          >
            <div className="space-y-3 rounded-2xl bg-[var(--surface)] p-4">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--brand-tint)] px-3.5 py-2.5 text-sm text-[var(--ink)]">
                Spicy veg under ₹300, no peanuts, arrives in 30 min.
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-full bg-[var(--success-tint)] px-2.5 py-1 text-xs font-medium text-[var(--success)]">
                  ✓ Searched restaurants
                </span>
                <span className="rounded-full bg-[var(--blocked-tint)] px-2.5 py-1 text-xs font-medium text-[var(--blocked)]">
                  2 peanut dishes hidden
                </span>
              </div>
              <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-[var(--surface-warm)] px-3.5 py-2.5 text-sm text-[var(--ink)]">
                Found two safe options under ₹300. Preview total is{" "}
                <strong className="tabular-nums">₹286</strong> including delivery
                and GST. Ready to place?
              </div>
              <div className="rounded-xl border border-[var(--line)] border-t-2 border-t-[var(--brand)] p-3 text-xs text-[var(--ink-muted)]">
                <div className="flex justify-between font-semibold text-[var(--ink)]">
                  <span>Order preview</span>
                  <span className="tabular-nums">₹286 · 24 min</span>
                </div>
                <p className="mt-1">Waiting for your yes before placing.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Three feature cards */}
        <section className="mt-16 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <Sparkles className="h-5 w-5 text-[var(--brand)]" />
            <h2 className="mt-3 text-lg font-semibold text-[var(--ink)]">
              Ask in your words
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              Change quantities, swap dishes, or order in Hinglish. Genie asks
              only one quick question when something is unclear.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <ShieldCheck className="h-5 w-5 text-[var(--brand)]" />
            <h2 className="mt-3 text-lg font-semibold text-[var(--ink)]">
              Safe for your diet
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              Allergens, veg/Jain/egg rules, closed restaurants, and order
              confirmations are blocked in code—never left to guesswork.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <Activity className="h-5 w-5 text-[var(--brand)]" />
            <h2 className="mt-3 text-lg font-semibold text-[var(--ink)]">
              Track live
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              Follow every step from Accepted to Delivered in real time and
              cancel before pickup if you change your mind.
            </p>
          </div>
        </section>

        {/* Developer MCP strip */}
        <section className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)] p-6 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
              <Plug className="h-4 w-4 text-[var(--brand)]" />
              Connect any MCP assistant
            </div>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Use Claude, Cursor, or MCP Inspector with your personal bearer
              token at <code className="font-mono text-xs">/mcp</code>.
            </p>
          </div>
          <Link
            href="/connect"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--brand)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand-tint)]"
          >
            Connect an assistant
          </Link>
        </section>
      </main>
    </div>
  );
}
