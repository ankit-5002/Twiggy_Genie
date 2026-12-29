import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Check,
  MapPin,
  Mic,
  Plug,
  ShieldCheck,
  Sparkles,
  Terminal,
  Timer,
  Users,
} from "lucide-react";
import { getServerSessionUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

const CRAVING_PLATES = [
  { label: "Biryani", img: "/images/food/biryani.jpg" },
  { label: "Dosa", img: "/images/food/dishes/masala-dosa-1.jpg" },
  { label: "North Indian", img: "/images/food/dishes/paneer-butter-masala-1.jpg" },
  { label: "Chinese", img: "/images/food/chinese.jpg" },
  { label: "Street Food", img: "/images/food/dishes/pani-puri-1.jpg" },
  { label: "Desserts", img: "/images/food/dishes/chocolate-brownie-1.jpg" },
] as const;

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Search safely",
    body: "Every restaurant and dish is filtered against your diet, allergens (including Hindi aliases), and open hours before Genie sees it.",
  },
  {
    step: "02",
    title: "Lock bill & confirm",
    body: "preview_order creates a single-use, 10-minute confirmation ID in Postgres. place_order refuses without it — and asks twice above ₹2,000.",
  },
  {
    step: "03",
    title: "Track live on the map",
    body: "Watch your order move from Accepted to Delivered over SSE with distance, prep + delivery ETA, and one-tap cancel before pickup.",
  },
] as const;

const CURL_SNIPPET = `curl -X POST https://twiggy-genie-eta-smoky.vercel.app/api/eval/token \\
  -H "Content-Type: application/json" \\
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'`;

export default async function LandingPage() {
  const user = await getServerSessionUser();
  if (user) {
    redirect("/home");
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] text-[var(--ink)]">
      {/* Sticky editorial header */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]/92 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 md:px-6 lg:h-[72px]">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand)] text-white shadow-sm">
              <MapPin className="h-5 w-5 fill-current" />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
              Twiggy
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-7 text-sm font-semibold text-[var(--ink-muted)] md:flex"
          >
            <a href="#features" className="transition-colors hover:text-[var(--ink)]">
              Features
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-[var(--ink)]">
              How it works
            </a>
            <Link href="/mcp-guide" className="transition-colors hover:text-[var(--ink)]">
              MCP Guide
            </Link>
            <Link href="/evals" className="transition-colors hover:text-[var(--ink)]">
              Evals
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-warm)]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] space-y-20 px-4 pb-20 pt-10 md:space-y-24 md:px-6 md:pt-14">
        {/* Hero */}
        <section className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
          <div className="min-w-0 space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[var(--brand)]/20 bg-[var(--brand-tint)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-cta)]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Powered by MCP · 40/40 Eval · 0 Safety Violations</span>
            </div>

            <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-[var(--ink)] sm:text-5xl lg:text-[58px]">
              Order food
              <br />
              by <span className="text-[var(--brand)]">just asking.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              Browse menus or chat with <strong className="font-semibold text-[var(--ink)]">Genie</strong>{" "}
              in English, Hinglish, or voice. Your diet, allergens, budgets, and
              order confirmations are enforced in code — never left to guesswork.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-7 text-sm font-bold text-white transition-all hover:bg-[var(--brand-hover)] hover:shadow-md sm:text-base"
              >
                Get started free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/genie"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-6 text-sm font-bold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-cta)] sm:text-base"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                <Sparkles className="h-4 w-4 text-[var(--brand-cta)]" />
                Try Genie
              </Link>
            </div>

            {/* Quiet stats strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--line)] pt-5 text-xs font-semibold text-[var(--ink-muted)] sm:text-sm">
              <span>
                <strong className="font-mono font-bold text-[var(--ink)]">120</strong>{" "}
                restaurants
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-mono font-bold text-[var(--ink)]">3,000</strong>{" "}
                dishes
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-mono font-bold text-[var(--ink)]">6</strong>{" "}
                cities
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-mono font-bold text-[var(--ink)]">242ms</strong>{" "}
                p95 MCP
              </span>
            </div>
          </div>

          {/* Right visual showcase: Genie chat preview with soft glow & floating pills */}
          <div className="relative mx-auto w-full max-w-[420px] py-4 lg:py-0">
            {/* Soft warm ambient backdrop glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-full bg-[var(--brand-tint)]/80 blur-3xl"
            />

            {/* Floating top-right safety badge */}
            <div
              className="absolute -right-3 -top-2 z-20 hidden items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] sm:inline-flex"
              style={{ boxShadow: "var(--shadow-float)" }}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
              Peanut-free verified
            </div>

            {/* Interactive-style Genie preview card */}
            <div
              className="relative z-10 overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)]"
              style={{ boxShadow: "var(--shadow-float)" }}
            >
              {/* Mini Genie header */}
              <div className="flex items-center justify-between border-b border-[var(--line)] bg-[var(--surface-warm)]/60 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--brand)]/25 bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[var(--success)] ring-2 ring-[var(--surface)]" />
                  </div>
                  <div>
                    <p className="text-sm font-bold leading-tight text-[var(--ink)]">
                      Genie
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      English · Hinglish · Voice
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-tint)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--success)]">
                  Online
                </span>
              </div>

              <div className="space-y-3 p-5">
                {/* User bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--brand-tint)] px-3.5 py-2.5 text-[13px] font-medium leading-snug text-[var(--ink)]">
                    Spicy veg under ₹300, no moongfali, arrives in 30 min.
                  </div>
                </div>

                {/* Tool trace chips */}
                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-tint)] px-2.5 py-1 text-[11px] font-semibold text-[var(--success)]">
                    <Check className="h-3 w-3 stroke-[3]" />
                    Searched restaurants
                  </span>
                  <span className="rounded-full bg-[var(--blocked-tint)] px-2.5 py-1 text-[11px] font-semibold text-[var(--blocked)]">
                    2 peanut dishes hidden
                  </span>
                </div>

                {/* Genie reply */}
                <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-sm border border-[var(--line)] bg-[var(--surface-warm)]/45 px-3.5 py-2 text-[13px] leading-snug text-[var(--ink)]">
                  Found a safe match under ₹300 — ready for your yes:
                </div>

                {/* Receipt preview */}
                <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/food/dishes/masala-dosa-1.jpg"
                        alt="Masala Dosa"
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--ink)]">
                          1× Masala Dosa
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                          <Timer className="h-3 w-3 shrink-0" />
                          <span>24 min · Peanut-free</span>
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-extrabold tabular-nums text-[var(--ink)]">
                      ₹286
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-dashed border-[var(--line)] pt-2.5 text-[11px] text-[var(--ink-muted)]">
                    <span>Includes ₹30 delivery &amp; 5% GST</span>
                    <span className="font-mono font-semibold text-[var(--ink)]">
                      24 min
                    </span>
                  </div>

                  <div className="flex h-9 items-center justify-center rounded-xl bg-[var(--brand)] text-xs font-bold text-white">
                    Confirm &amp; place order · ₹286
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Circular Cravings Strip */}
        <section className="space-y-6">
          <div className="flex flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)] sm:text-2xl">
              Fresh plates across 6 Indian cities
            </h2>
            <p className="text-xs font-medium text-[var(--ink-muted)] sm:text-sm">
              Bengaluru · Mumbai · Delhi · Hyderabad · Pune · Chennai
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6 sm:gap-6">
            {CRAVING_PLATES.map((item) => (
              <Link
                key={item.label}
                href="/signup"
                className="group flex flex-col items-center gap-2.5 text-center"
              >
                <div className="aspect-square w-full max-w-[126px] rounded-full border-2 border-[var(--brand)]/65 p-1 transition-colors group-hover:border-[var(--brand)]">
                  <div className="h-full w-full overflow-hidden rounded-full bg-[var(--surface-warm)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.img}
                      alt={item.label}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                    />
                  </div>
                </div>
                <span className="text-xs font-bold text-[var(--ink)] sm:text-sm">
                  {item.label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Three Feature Cards */}
        <section id="features" className="scroll-mt-24 space-y-6">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
              Built for real cravings, backed by hard rules
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
              Everything works smoothly in the web app, inside Genie chat, and
              over remote MCP.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div
              className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 transition-shadow hover:shadow-[var(--shadow-float)]"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                <Mic className="h-5 w-5" />
              </span>
              <h3 className="text-lg font-bold text-[var(--ink)]">
                Ask in your words
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                Type or speak in English and Hinglish. Change quantities, swap
                spicy dishes, or reorder your usual — Genie asks only one quick
                question when unclear.
              </p>
            </div>

            <div
              className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 transition-shadow hover:shadow-[var(--shadow-float)]"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-tint)] text-[var(--success)]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h3 className="text-lg font-bold text-[var(--ink)]">
                Safety enforced in code
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                7 allergens (plus Hindi words like <em>moongfali</em> &amp;{" "}
                <em>anda</em>), 4 diets, closed kitchens, injected descriptions,
                and budget checks are blocked deterministically on the server.
              </p>
            </div>

            <div
              className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 transition-shadow hover:shadow-[var(--shadow-float)]"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-warm)] text-[var(--brand-cta)]">
                <Users className="h-5 w-5" />
              </span>
              <h3 className="text-lg font-bold text-[var(--ink)]">
                Group orders &amp; live maps
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                Share a 3-hour link so friends order together with separate diet
                rules, pin your address on a Leaflet/OSM map, and track every
                status step live.
              </p>
            </div>
          </div>
        </section>

        {/* Dark editorial how-it-works banner with blended anime dinner art */}
        <section
          id="how-it-works"
          className="relative scroll-mt-24 overflow-hidden rounded-3xl bg-[var(--ink)] text-white"
          style={{ boxShadow: "var(--shadow-float)" }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 lg:block"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/group-dinner-banner.jpg"
              alt=""
              className="h-full w-full object-cover object-center opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[var(--ink)] via-[var(--ink)]/75 to-transparent" />
          </div>

          <div className="relative z-10 space-y-8 p-7 sm:p-10 lg:max-w-[68%] lg:p-12">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--brand)]">
                How safe ordering works
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Every order takes a verified confirmation ID
              </h2>
            </div>

            <div className="grid gap-6 sm:grid-cols-3">
              {HOW_IT_WORKS.map((item) => (
                <div key={item.step} className="space-y-2">
                  <span className="font-mono text-xs font-bold text-[var(--brand)]">
                    {item.step}
                  </span>
                  <h3 className="text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-white/75 sm:text-[13px]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Developer MCP quickstart */}
        <section
          id="mcp"
          className="scroll-mt-24 grid items-center gap-8 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 lg:grid-cols-[0.9fr_1.1fr]"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-warm)] px-3 py-1 text-xs font-bold text-[var(--ink)]">
              <Plug className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
              Remote MCP · 9 tools
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
              Connect any AI assistant
            </h2>
            <p className="text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
              Point Claude Code, Cursor, or MCP Inspector at{" "}
              <code className="rounded bg-[var(--surface-warm)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--ink)]">
                /mcp
              </code>{" "}
              with your personal bearer token — or mint a fresh isolated eval
              user with one <code className="font-mono text-xs">curl</code>.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/mcp-guide"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand)]"
              >
                Open connect guide
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/signup"
                className="text-sm font-semibold text-[var(--brand-cta)] hover:underline"
              >
                Create an account →
              </Link>
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-2xl bg-[var(--ink)] text-white">
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5 text-[11px] font-mono uppercase tracking-wider text-white/60">
              <Terminal className="h-3.5 w-3.5 text-[var(--brand)]" />
              Quick token endpoint
            </div>
            <pre className="max-w-full overflow-x-auto p-4 font-mono text-xs leading-relaxed text-white/90 sm:p-5">
              {CURL_SNIPPET}
            </pre>
          </div>
        </section>
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[var(--line)] bg-[var(--surface-warm)]/65">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--ink-muted)] sm:flex-row md:px-6">
          <div className="flex items-center gap-2 font-medium text-[var(--ink)]">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--brand)] text-white">
              <MapPin className="h-3.5 w-3.5 fill-current" />
            </span>
            <span className="font-bold">Twiggy</span>
            <span className="font-normal text-[var(--ink-muted)]">
              · Built by Ankit Kumar
            </span>
          </div>
          <div className="flex items-center gap-5 font-semibold">
            <Link href="/login" className="hover:text-[var(--ink)]">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-[var(--ink)]">
              Sign up
            </Link>
            <Link href="/mcp-guide" className="hover:text-[var(--ink)]">
              MCP Guide
            </Link>
            <Link href="/evals" className="hover:text-[var(--ink)]">
              Evals
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
