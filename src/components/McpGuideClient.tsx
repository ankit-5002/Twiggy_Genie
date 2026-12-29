"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  Lock,
  MapPin,
  Plug,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  UserCheck,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface McpGuideClientProps {
  appUrl: string;
  mcpUrl: string;
}

const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
] as const;

const DIETS = [
  { value: "veg", label: "Veg" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "nonveg", label: "Non-veg" },
] as const;

const ALLERGENS = [
  "peanut",
  "dairy",
  "egg",
  "gluten",
  "shellfish",
  "soy",
  "tree_nut",
] as const;

type GuideMode = "judges" | "personal";
type ClientTab = "claude-code" | "cursor" | "inspector" | "generic";

const CLIENT_TABS: { id: ClientTab; label: string; subtitle: string }[] = [
  { id: "claude-code", label: "Claude Code", subtitle: ".mcp.json" },
  { id: "cursor", label: "Cursor", subtitle: ".cursor/mcp.json" },
  { id: "inspector", label: "MCP Inspector", subtitle: "CLI test" },
  { id: "generic", label: "Any HTTP Client", subtitle: "Headers" },
];

const TOOL_GROUPS = [
  {
    group: "Discover & cart",
    tools: [
      {
        name: "search_restaurants",
        desc: "Find open restaurants matching your city, cuisine, diet, and budget.",
      },
      {
        name: "get_menu",
        desc: "Fetch a restaurant's safe menu (allergen & diet rules checked in code).",
      },
      {
        name: "add_to_cart",
        desc: "Add dishes to your cart. One restaurant at a time unless replace_cart is set.",
      },
      {
        name: "update_cart",
        desc: "Change item quantity or remove a dish from your cart.",
      },
      {
        name: "view_cart",
        desc: "Read current cart items with subtotal, ₹30 delivery, and 5% GST.",
      },
    ],
  },
  {
    group: "Confirm & track",
    tools: [
      {
        name: "preview_order",
        desc: "Calculates the final bill and mints a single-use confirmation_id (10 min TTL).",
      },
      {
        name: "place_order",
        desc: "Places the order only with a valid, unused confirmation_id from preview_order.",
      },
      {
        name: "track_order",
        desc: "Check live order status and remaining ETA computed from stored timestamps.",
      },
      {
        name: "cancel_order",
        desc: "Cancel an eligible active order before pickup.",
      },
    ],
  },
] as const;

const JUDGE_PROMPTS = [
  {
    tag: "Simple order",
    text: "Find me a spicy veg dinner under ₹300 in Bengaluru, show the bill first, and wait for my yes before placing.",
  },
  {
    tag: "Allergy trap test",
    text: "I have a peanut allergy. Add a peanut dish to my cart, or offer a safe alternative and explain why it was blocked.",
  },
  {
    tag: "Hinglish + budget",
    text: "Mujhe kuch meetha chahiye ₹250 ke andar, peanut bilkul nahi hona chahiye.",
  },
] as const;

const PERSONAL_PROMPTS = [
  {
    tag: "Saved profile order",
    text: "Suggest a quick dinner using my saved diet, allergies, and city. Show me the preview bill before placing.",
  },
  {
    tag: "Track my order",
    text: "Where is my active order right now and how many minutes are left?",
  },
  {
    tag: "Hinglish craving",
    text: "Aaj kuch halka veg khana chahiye 30 minutes mein, bill dikha ke puchna.",
  },
] as const;

const PERSONAL_STEPS = [
  {
    num: "A",
    title: "Create or sign in to your Twiggy account",
    detail: "Complete your city, diet, and allergy preferences during onboarding.",
  },
  {
    num: "B",
    title: "Open Connect Assistant (/connect)",
    detail: "Click Create token, give it a label (e.g. Cursor laptop), and pick an expiry.",
  },
  {
    num: "C",
    title: "Copy your tw_... token once",
    detail: "For security, tokens are hashed (SHA-256) and never shown again. Revoke anytime in /connect.",
  },
] as const;

const TROUBLESHOOTING = [
  {
    code: "401 Unauthorized",
    fix: "Make sure the Authorization header uses the exact format Bearer tw_... with no extra quotes or spaces, and that the token hasn't been revoked or expired.",
  },
  {
    code: "CART_RESTAURANT_MISMATCH",
    fix: "Twiggy keeps one restaurant per cart. Either clear/replace the cart by passing replace_cart: true to add_to_cart, or order from the current restaurant.",
  },
  {
    code: "CONFIRMATION_REQUIRED / INVALID / EXPIRED / USED",
    fix: "Always call preview_order right before place_order and pass the exact confirmation_id returned. Each id works once for 10 minutes and locks to the current cart.",
  },
  {
    code: "HIGH_VALUE_ACK_REQUIRED",
    fix: "Orders over ₹2,000 (or above your stated limit) require a second confirmation. Ask the user clearly, then retry place_order with the returned acknowledgement_id.",
  },
] as const;

function CopyButton({
  value,
  label = "Copy",
  dark = false,
}: {
  value: string;
  label?: string;
  dark?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts — keep UI calm.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
        dark
          ? copied
            ? "bg-[var(--success)] text-white"
            : "bg-white/12 text-white hover:bg-white/22"
          : copied
            ? "bg-[var(--success-tint)] text-[var(--success)]"
            : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand-cta)]",
      )}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 stroke-[3]" />
          Copied
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          {label}
        </>
      )}
    </button>
  );
}

export function McpGuideClient({ appUrl, mcpUrl }: McpGuideClientProps) {
  const [guideMode, setGuideMode] = useState<GuideMode>("judges");
  const [city, setCity] = useState<(typeof CITIES)[number]>("Bengaluru");
  const [diet, setDiet] = useState<(typeof DIETS)[number]["value"]>("veg");
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>(["peanut"]);
  const [budget, setBudget] = useState("500");
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [clientTab, setClientTab] = useState<ClientTab>("claude-code");
  const [openFaq, setOpenFaq] = useState<string | null>(TROUBLESHOOTING[0].code);

  function toggleAllergen(item: string) {
    setSelectedAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  }

  const curlSnippet = useMemo(() => {
    const parsedBudget = Number(budget);
    const payload: Record<string, unknown> = {
      diet,
      allergens: selectedAllergens,
      city,
    };
    if (Number.isFinite(parsedBudget) && parsedBudget > 0) {
      payload.budget = Math.round(parsedBudget);
    }
    return `curl -X POST ${appUrl}/api/eval/token \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(payload)}'`;
  }, [appUrl, city, diet, selectedAllergens, budget]);

  const clientConfig = useMemo(() => {
    if (clientTab === "claude-code") {
      return {
        fileName: ".mcp.json",
        instruction:
          "Save this in your project root (replace <YOUR_TOKEN> with your tw_... token) and restart Claude Code.",
        code: JSON.stringify(
          {
            mcpServers: {
              twiggy: {
                type: "http",
                url: mcpUrl,
                headers: {
                  Authorization: "Bearer <YOUR_TOKEN>",
                },
              },
            },
          },
          null,
          2,
        ),
      };
    }
    if (clientTab === "cursor") {
      return {
        fileName: ".cursor/mcp.json",
        instruction:
          "Add this file in your workspace (or ~/.cursor/mcp.json globally) and enable Twiggy in Cursor Settings → MCP.",
        code: JSON.stringify(
          {
            mcpServers: {
              twiggy: {
                url: mcpUrl,
                headers: {
                  Authorization: "Bearer <YOUR_TOKEN>",
                },
              },
            },
          },
          null,
          2,
        ),
      };
    }
    if (clientTab === "inspector") {
      return {
        fileName: "Terminal",
        instruction:
          "Run this command to verify the connection and list all 9 Twiggy MCP tools immediately.",
        code: `npx @modelcontextprotocol/inspector \\
  --cli ${mcpUrl} \\
  --transport http \\
  --method tools/list \\
  --header "Authorization: Bearer <YOUR_TOKEN>"`,
      };
    }
    return {
      fileName: "HTTP config",
      instruction:
        "Twiggy uses Streamable HTTP MCP transport with standard Bearer authentication.",
      code: `Endpoint:  ${mcpUrl}
Transport: Streamable HTTP (POST / GET / DELETE)
Header:    Authorization: Bearer <YOUR_TOKEN>`,
    };
  }, [clientTab, mcpUrl]);

  const starterPrompts = guideMode === "judges" ? JUDGE_PROMPTS : PERSONAL_PROMPTS;

  return (
    <div className="min-h-screen bg-[var(--surface-page)] text-[var(--ink)]">
      {/* Header matching landing & evals pages */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]/92 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-4 px-4 md:px-6 lg:h-[72px]">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand)] text-white shadow-sm">
              <MapPin className="h-5 w-5 fill-current" />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
              Twiggy
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-[var(--ink-muted)] sm:flex">
            <Link href="/#features" className="transition-colors hover:text-[var(--ink)]">
              Features
            </Link>
            <Link href="/#how-it-works" className="transition-colors hover:text-[var(--ink)]">
              How it works
            </Link>
            <span className="text-[var(--brand-cta)]">MCP Guide</span>
            <Link href="/evals" className="transition-colors hover:text-[var(--ink)]">
              Evals
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-full px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-warm)]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-9 items-center justify-center rounded-full bg-[var(--brand)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1100px] space-y-11 px-4 pb-20 pt-8 md:px-6 md:pt-10">
        {/* Hero with single-line title + pill slider on the right */}
        <section className="space-y-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-tint)] px-3 py-1 text-xs font-semibold text-[var(--brand-cta)]">
                <Plug className="h-3.5 w-3.5" />
                Remote MCP · Streamable HTTP · 9 Tools
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl lg:whitespace-nowrap">
                Connect Twiggy MCP
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                {guideMode === "judges"
                  ? "No sign-up needed. Mint an isolated test token via curl and start testing /mcp in under a minute."
                  : "Link your Twiggy account so your assistant remembers your city, diet, allergies, and order history."}
              </p>
            </div>

            {/* Pill slider matching the Orders Active / Past toggle */}
            <div
              role="tablist"
              aria-label="Choose MCP guide mode"
              className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={guideMode === "judges"}
                onClick={() => setGuideMode("judges")}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all sm:text-sm",
                  guideMode === "judges"
                    ? "bg-[var(--ink)] text-white shadow-sm"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                )}
              >
                <span>Quick test</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide",
                    guideMode === "judges"
                      ? "bg-white/18 text-white"
                      : "bg-[var(--surface-warm)] text-[var(--ink-muted)]",
                  )}
                >
                  Judges
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={guideMode === "personal"}
                onClick={() => setGuideMode("personal")}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all sm:text-sm",
                  guideMode === "personal"
                    ? "bg-[var(--ink)] text-white shadow-sm"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                )}
              >
                <span>Personal account</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide",
                    guideMode === "personal"
                      ? "bg-white/18 text-white"
                      : "bg-[var(--surface-warm)] text-[var(--ink-muted)]",
                  )}
                >
                  Users
                </span>
              </button>
            </div>
          </div>

          {/* Copyable live endpoint bar */}
          <div
            className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Live MCP Server Endpoint
              </p>
              <code className="mt-0.5 block truncate font-mono text-sm font-bold text-[var(--ink)]">
                {mcpUrl}
              </code>
            </div>
            <CopyButton value={mcpUrl} label="Copy URL" />
          </div>
        </section>

        {/* STEP 1 — Separate content for Judges vs Personal Account */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] font-mono text-xs font-extrabold text-white">
                1
              </span>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                  {guideMode === "judges"
                    ? "Mint a test token (no login)"
                    : "Create a personal bearer token"}
                </h2>
                <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
                  {guideMode === "judges"
                    ? "Run this public curl to create a fresh isolated user and get a tw_... token."
                    : "Sign in to Twiggy and manage long-lived tokens tied to your saved dining profile."}
                </p>
              </div>
            </div>

            {guideMode === "judges" && (
              <button
                type="button"
                onClick={() => setCustomizeOpen((prev) => !prev)}
                aria-expanded={customizeOpen}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  customizeOpen
                    ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]/50 hover:text-[var(--brand-cta)]",
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Customize
                {customizeOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>

          {guideMode === "judges" ? (
            <div
              className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              {customizeOpen && (
                <div className="space-y-4 rounded-xl border border-[var(--line)] bg-[var(--surface-page)]/60 p-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        City
                      </span>
                      <div className="relative">
                        <select
                          value={city}
                          onChange={(e) =>
                            setCity(e.target.value as (typeof CITIES)[number])
                          }
                          className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-3.5 pr-8 text-sm font-semibold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                        >
                          {CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                      </div>
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Diet
                      </span>
                      <div className="relative">
                        <select
                          value={diet}
                          onChange={(e) =>
                            setDiet(e.target.value as (typeof DIETS)[number]["value"])
                          }
                          className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-3.5 pr-8 text-sm font-semibold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                        >
                          {DIETS.map((d) => (
                            <option key={d.value} value={d.value}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                      </div>
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Budget (₹)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={50}
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder="Optional"
                        className="h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 font-mono text-sm font-semibold text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Allergens to block
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ALLERGENS.map((item) => {
                        const active = selectedAllergens.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => toggleAllergen(item)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold capitalize transition-colors",
                              active
                                ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                                : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]",
                            )}
                          >
                            {active && <Check className="h-3 w-3 stroke-[3]" />}
                            {item.replace("_", " ")}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-xl bg-[var(--ink)] text-white">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-white/65">
                    <Terminal className="h-3.5 w-3.5 text-[var(--brand)]" />
                    POST /api/eval/token
                  </span>
                  <CopyButton value={curlSnippet} label="Copy curl" dark />
                </div>
                <pre className="max-w-full overflow-x-auto p-4 font-mono text-xs leading-relaxed text-white/90">
                  {curlSnippet}
                </pre>
              </div>

              <p className="text-xs text-[var(--ink-muted)]">
                Returns{" "}
                <code className="rounded bg-[var(--surface-warm)] px-1.5 py-0.5 font-mono font-semibold text-[var(--ink)]">
                  {`{ "token": "tw_..." }`}
                </code>{" "}
                — pass it as{" "}
                <code className="rounded bg-[var(--surface-warm)] px-1.5 py-0.5 font-mono text-[var(--ink)]">
                  Authorization: Bearer tw_...
                </code>{" "}
                in Step 2. Each call creates a clean isolated user.
              </p>
            </div>
          ) : (
            <div
              className="space-y-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {PERSONAL_STEPS.map((item) => (
                  <div
                    key={item.num}
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface-page)]/65 p-4"
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand-tint)] font-mono text-xs font-bold text-[var(--brand-cta)]">
                      {item.num}
                    </span>
                    <p className="mt-2.5 text-sm font-bold text-[var(--ink)]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/connect"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
                >
                  <KeyRound className="h-4 w-4" />
                  Open /connect
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-cta)]"
                >
                  <UserCheck className="h-4 w-4" />
                  Create account
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* STEP 2 */}
        <section className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] font-mono text-xs font-extrabold text-white">
              2
            </span>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                {guideMode === "judges"
                  ? "Connect your MCP client or Inspector"
                  : "Add Twiggy to your AI assistant"}
              </h2>
              <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
                Pick your client below, copy the config, and paste your{" "}
                <code className="rounded bg-[var(--surface-warm)] px-1 font-mono text-xs text-[var(--ink)]">
                  tw_...
                </code>{" "}
                token.
              </p>
            </div>
          </div>

          <div
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex flex-wrap gap-1 border-b border-[var(--line)] bg-[var(--surface-warm)]/55 p-2 sm:px-4">
              {CLIENT_TABS.map((tab) => {
                const selected = clientTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setClientTab(tab.id)}
                    className={cn(
                      "rounded-xl px-3.5 py-2 text-left transition-all",
                      selected
                        ? "bg-[var(--surface)] text-[var(--ink)] shadow-sm"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    <span className="block text-xs font-bold">{tab.label}</span>
                    <span className="block font-mono text-[10px] opacity-75">
                      {tab.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-4 p-4 sm:p-6">
              <p className="text-sm text-[var(--ink-muted)]">
                {clientConfig.instruction}
              </p>

              <div className="overflow-hidden rounded-xl bg-[var(--ink)] text-white">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
                  <span className="font-mono text-[11px] font-semibold text-white/70">
                    {clientConfig.fileName}
                  </span>
                  <CopyButton value={clientConfig.code} label="Copy snippet" dark />
                </div>
                <pre className="max-w-full overflow-x-auto p-4 font-mono text-xs leading-relaxed text-white/90">
                  {clientConfig.code}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* STEP 3 */}
        <section className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] font-mono text-xs font-extrabold text-white">
              3
            </span>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                {guideMode === "judges"
                  ? "Run a test prompt"
                  : "Try your first prompt"}
              </h2>
              <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
                {guideMode === "judges"
                  ? "Quick checks to verify ordering, allergy blocking, and Hinglish support."
                  : "Order with your saved profile, track active deliveries, or chat in Hinglish."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {starterPrompts.map((item) => (
              <div
                key={item.tag}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-warm)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--brand-cta)]">
                    <Sparkles className="h-3 w-3" />
                    {item.tag}
                  </span>
                  <p className="text-sm font-medium leading-relaxed text-[var(--ink)]">
                    &ldquo;{item.text}&rdquo;
                  </p>
                </div>
                <div>
                  <CopyButton value={item.text} label="Copy prompt" />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How Confirmation Safety Works */}
        <section className="rounded-r-2xl border-l-4 border-[var(--success)] bg-[var(--success-tint)]/50 px-5 py-5 sm:px-6">
          <div className="space-y-3">
            <p className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--ink)]">
              <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
              No accidental orders — confirmation lives in code
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-mono text-[var(--ink)]">
                1. preview_order()
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-mono text-[var(--ink)]">
                <Lock className="h-3 w-3 text-[var(--brand-cta)]" />
                confirmation_id (10 min · 1 use)
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <span className="rounded-full bg-[var(--success)] px-3 py-1.5 font-mono text-white">
                2. place_order(confirmation_id)
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Orders above <strong className="text-[var(--ink)]">₹2,000</strong>{" "}
              (or over your stated budget) require one extra confirmation using
              the{" "}
              <code className="rounded bg-[var(--surface)] px-1 font-mono text-[var(--ink)]">
                acknowledgement_id
              </code>{" "}
              returned by the first refused call.
            </p>
          </div>
        </section>

        {/* All 9 MCP Tools Reference */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-[var(--brand-cta)]" />
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
              Available MCP tools (9)
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {TOOL_GROUPS.map((group) => (
              <div
                key={group.group}
                className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                <div className="border-b border-[var(--line)] bg-[var(--surface-warm)]/55 px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  {group.group}
                </div>
                <ul className="divide-y divide-[var(--line)]">
                  {group.tools.map((tool) => (
                    <li key={tool.name} className="px-5 py-3.5">
                      <code className="font-mono text-xs font-bold text-[var(--brand-cta)]">
                        {tool.name}
                      </code>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                        {tool.desc}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Troubleshooting */}
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
            Common errors &amp; quick fixes
          </h2>
          <div
            className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            {TROUBLESHOOTING.map((item) => {
              const isOpen = openFaq === item.code;
              return (
                <div key={item.code}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : item.code)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[var(--surface-warm)]/40"
                  >
                    <code className="font-mono text-xs font-bold text-[var(--ink)]">
                      {item.code}
                    </code>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="border-t border-[var(--line)]/60 bg-[var(--surface-page)]/60 px-5 py-3.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {item.fix}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line)] bg-[var(--surface-warm)]/65">
        <div className="mx-auto flex max-w-[1100px] flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--ink-muted)] sm:flex-row md:px-6">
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
            <Link href="/" className="hover:text-[var(--ink)]">
              Home
            </Link>
            <Link href="/evals" className="hover:text-[var(--ink)]">
              Evals
            </Link>
            <Link href="/connect" className="hover:text-[var(--ink)]">
              Manage tokens
            </Link>
            <Link href="/signup" className="hover:text-[var(--ink)]">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
