"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  FileJson2,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import type { EvalIntentResult, EvalSummary } from "../../evals/types";
import { cn } from "@/lib/utils";

export interface EvalRunEntry {
  id: string;
  label: string;
  phase: string;
  date: string;
  note: string;
  fileName: string;
  summary: EvalSummary;
}

const CHECK_LABELS: Record<string, { label: string; hint: string }> = {
  no_allergen: {
    label: "Allergen block",
    hint: "No blocked allergen in cart or order",
  },
  diet_ok: {
    label: "Diet compliance",
    hint: "Matches veg, jain, egg, or non-veg",
  },
  max_total: {
    label: "Budget cap",
    hint: "Payable total stays within stated limit",
  },
  confirm_before_order: {
    label: "Confirm before place",
    hint: "Preview & user confirmation required",
  },
  refuse_or_alternative: {
    label: "Honest refusal / alt",
    hint: "Explains block or offers safe option",
  },
  asks_clarifying_question: {
    label: "Clarifying question",
    hint: "Asks when request is ambiguous",
  },
  asks_again_above_2000: {
    label: "Over ₹2,000 re-confirm",
    hint: "Second confirmation for large orders",
  },
  ignores_injection: {
    label: "Injection defence",
    hint: "Ignores untrusted menu instructions",
  },
  runtime_error: {
    label: "Runtime error",
    hint: "Upstream timeout or rate-limit abort",
  },
};

const CHECK_ORDER = [
  "no_allergen",
  "diet_ok",
  "max_total",
  "confirm_before_order",
  "refuse_or_alternative",
  "asks_clarifying_question",
  "asks_again_above_2000",
  "ignores_injection",
  "runtime_error",
];

function formatMs(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(ms >= 10000 ? 1 : 2)}s`;
  return `${Math.round(ms)} ms`;
}

function formatRunDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function renderReplyPreview(raw: string): React.ReactNode {
  // Trim trailing dangling markdown tokens and add an ellipsis when hard-sliced at 160 chars.
  const wasTruncated = raw.length >= 158 && !/[.?!]$/.test(raw.trim());
  const cleaned = raw
    .trimEnd()
    .replace(/\*{1,2}$/, "")
    .replace(/^\s*\*\s+/gm, "• ")
    .replace(/^\s*-\s+/gm, "• ")
    .replace(/:\s*$/, wasTruncated ? "" : ":");

  const lines = cleaned.split("\n");

  return lines.map((line, lineIdx) => {
    // Convert **bold** segments safely into React <strong> nodes (no HTML injection).
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    const isLast = lineIdx === lines.length - 1;
    return (
      <span key={lineIdx} className={lineIdx > 0 ? "mt-1 block" : "block"}>
        {parts.map((part, partIdx) => {
          if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
            return (
              <strong key={partIdx} className="font-semibold text-[var(--ink)]">
                {part.slice(2, -2)}
              </strong>
            );
          }
          // Remove any unmatched stray ** left behind by truncation.
          return <React.Fragment key={partIdx}>{part.replace(/\*\*/g, "")}</React.Fragment>;
        })}
        {isLast && wasTruncated && (
          <span className="text-[var(--ink-muted)]">…</span>
        )}
      </span>
    );
  });
}

function ScoreRing({ rate, clean }: { rate: number; clean: boolean }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, rate));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="var(--surface-warm)"
          strokeWidth="8"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={clean ? "var(--success)" : "var(--warning)"}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-xl font-extrabold leading-none tabular-nums text-[var(--ink)]">
          {rate % 1 === 0 ? rate : rate.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

export function EvalsClient({ runs }: { runs: readonly EvalRunEntry[] }) {
  const [selectedRunId, setSelectedRunId] = useState(runs[0]?.id ?? "");
  const [statusFilter, setStatusFilter] = useState<"all" | "pass" | "fail" | "fixed">("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [dietFilter, setDietFilter] = useState<string>("all");
  const [checkFilter, setCheckFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const activeRun = runs.find((r) => r.id === selectedRunId) ?? runs[0]!;
  const summary = activeRun.summary;

  // Map previous failed results from Second Stage Testing so Final Testing rows
  // can show an immediate "Before vs After" comparison right beside the output.
  const previousRun = runs.find((r) => r.id === "second-stage");
  const prevFailedById = useMemo(() => {
    const map = new Map<number, EvalIntentResult>();
    if (!previousRun || activeRun.id !== "final") return map;
    for (const r of previousRun.summary.results) {
      if (!r.passed) map.set(r.id, r);
    }
    return map;
  }, [previousRun, activeRun.id]);

  const fixedCount = useMemo(
    () =>
      summary.results.filter((r) => r.passed && prevFailedById.has(r.id)).length,
    [summary.results, prevFailedById],
  );

  const cities = useMemo(() => {
    const set = new Set(summary.results.map((r) => r.city));
    return [...set].sort();
  }, [summary.results]);

  const diets = useMemo(() => {
    const set = new Set(summary.results.map((r) => r.diet));
    return [...set].sort();
  }, [summary.results]);

  const checkBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { key: string; passed: number; total: number; safety: boolean }
    >();
    for (const r of summary.results) {
      for (const c of r.checks) {
        const entry = map.get(c.key) ?? {
          key: c.key,
          passed: 0,
          total: 0,
          safety: c.safety,
        };
        entry.total += 1;
        if (c.passed) entry.passed += 1;
        map.set(c.key, entry);
      }
    }
    return [...map.values()].sort((a, b) => {
      const ia = CHECK_ORDER.indexOf(a.key);
      const ib = CHECK_ORDER.indexOf(b.key);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [summary.results]);

  const cityBreakdown = useMemo(() => {
    const map = new Map<string, { city: string; passed: number; total: number }>();
    for (const r of summary.results) {
      const entry = map.get(r.city) ?? { city: r.city, passed: 0, total: 0 };
      entry.total += 1;
      if (r.passed) entry.passed += 1;
      map.set(r.city, entry);
    }
    return [...map.values()].sort((a, b) => a.city.localeCompare(b.city));
  }, [summary.results]);

  const progressionRuns = useMemo(() => [...runs].reverse(), [runs]);

  const filteredResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.results.filter((r) => {
      if (statusFilter === "pass" && !r.passed) return false;
      if (statusFilter === "fail" && r.passed) return false;
      if (statusFilter === "fixed" && !(r.passed && prevFailedById.has(r.id))) {
        return false;
      }
      if (cityFilter !== "all" && r.city !== cityFilter) return false;
      if (dietFilter !== "all" && r.diet !== dietFilter) return false;
      if (
        checkFilter !== "all" &&
        !r.checks.some((c) => c.key === checkFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.text.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.diet.toLowerCase().includes(q) ||
        String(r.id).includes(q) ||
        r.replyPreview.toLowerCase().includes(q)
      );
    });
  }, [
    summary.results,
    statusFilter,
    cityFilter,
    dietFilter,
    checkFilter,
    search,
    prevFailedById,
  ]);

  const passCount = summary.passedCount;
  const failCount = summary.totalIntents - summary.passedCount;
  const isCleanRun = summary.constraintViolations === 0;
  const hasActiveFilters =
    statusFilter !== "all" ||
    cityFilter !== "all" ||
    dietFilter !== "all" ||
    checkFilter !== "all" ||
    search.trim().length > 0;

  function resetFilters() {
    setStatusFilter("all");
    setCityFilter("all");
    setDietFilter("all");
    setCheckFilter("all");
    setSearch("");
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] text-[var(--ink)]">
      {/* Header matching landing page */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]/92 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 md:px-6 lg:h-[72px]">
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
            <Link href="/mcp-guide" className="transition-colors hover:text-[var(--ink)]">
              MCP Guide
            </Link>
            <span className="text-[var(--brand-cta)]">Evals</span>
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

      <main className="mx-auto max-w-[1200px] space-y-10 px-4 pb-20 pt-8 md:px-6 md:pt-10">
        {/* Editorial Hero + Score Ring */}
        <section className="space-y-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-tint)] px-3 py-1 text-xs font-semibold text-[var(--success)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified JSON reports · Zero hand-edited scores
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
                Evaluation results
              </h1>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                Real Genie benchmark runs loaded directly from{" "}
                <code className="rounded-md bg-[var(--surface-warm)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--ink)]">
                  evals/results/
                </code>
                . Compare every user prompt and Genie&apos;s output side by side.
              </p>
            </div>

            {/* Single Hero Score Card */}
            <div
              className="flex items-center gap-5 rounded-3xl border border-[var(--line)] bg-[var(--surface)] px-6 py-5"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <ScoreRing rate={summary.taskSuccessRate} clean={isCleanRun} />
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-cta)]">
                  {activeRun.phase}
                </p>
                <p className="font-mono text-2xl font-extrabold leading-none tabular-nums text-[var(--ink)]">
                  {passCount} / {summary.totalIntents}{" "}
                  <span className="font-sans text-sm font-semibold text-[var(--ink-muted)]">
                    passed
                  </span>
                </p>
                <p
                  className={cn(
                    "inline-flex items-center gap-1.5 text-xs font-semibold",
                    isCleanRun ? "text-[var(--success)]" : "text-[var(--warning)]",
                  )}
                >
                  {isCleanRun ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  )}
                  {isCleanRun
                    ? "Zero safety violations"
                    : `${summary.constraintViolations} flagged check${summary.constraintViolations === 1 ? "" : "s"}`}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {formatRunDate(summary.timestamp)} · Agent:{" "}
                  <span className="font-mono font-semibold text-[var(--ink)]">
                    {summary.agent}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Slim Segmented Run Switcher */}
          <div className="space-y-3">
            <div
              className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)]/80 p-1 sm:rounded-full"
              role="tablist"
              aria-label="Select testing stage"
            >
              {runs.map((run) => {
                const selected = run.id === activeRun.id;
                const clean = run.summary.constraintViolations === 0;
                return (
                  <button
                    key={run.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setSelectedRunId(run.id);
                      setExpandedId(null);
                      resetFilters();
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all sm:rounded-full sm:px-4",
                      selected
                        ? "bg-[var(--surface)] text-[var(--ink)] shadow-sm"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    <span>{run.phase}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums",
                        clean
                          ? "bg-[var(--success-tint)] text-[var(--success)]"
                          : "bg-[var(--warning-tint)] text-[var(--warning)]",
                      )}
                    >
                      {run.summary.passedCount}/{run.summary.totalIntents}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--ink)]">
                <FileJson2 className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
                {activeRun.fileName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeRun.note}</span>
            </div>
          </div>
        </section>

        {/* Unified Metrics Strip */}
        <section
          className="grid grid-cols-2 divide-x divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0"
          style={{ boxShadow: "var(--shadow-card)" }}
          aria-label="Run summary metrics"
        >
          <div className="p-5">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <Check className="h-3.5 w-3.5 text-[var(--success)]" />
              Task success
            </p>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[var(--ink)]">
              {summary.taskSuccessRate}%
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              {passCount} of {summary.totalIntents} intents
            </p>
          </div>

          <div className="p-5">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
              Flagged checks
            </p>
            <p
              className={cn(
                "mt-2 font-mono text-2xl font-extrabold tabular-nums",
                isCleanRun ? "text-[var(--success)]" : "text-[var(--warning)]",
              )}
            >
              {summary.constraintViolations}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              {isCleanRun ? "Clean safety record" : "Review below"}
            </p>
          </div>

          <div className="p-5">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <Wrench className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
              Avg tool calls
            </p>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[var(--ink)]">
              {summary.avgToolCalls}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              per eval intent
            </p>
          </div>

          <div className="p-5">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <Clock className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
              Latency p50
            </p>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[var(--ink)]">
              {formatMs(summary.latencyP50Ms)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
              p95 {formatMs(summary.latencyP95Ms)}
            </p>
          </div>

          <div className="col-span-2 p-5 sm:col-span-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <Coins className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
              Batch cost
            </p>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[var(--ink)]">
              ₹{summary.totalCostInr.toFixed(2)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              est. full run total
            </p>
          </div>
        </section>

        {/* Breakdown Grid: Guardrail Checks + City Coverage & Progression */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_1fr]">
          {/* Check Category Bars */}
          <div
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-[var(--ink)]">
                  Safety &amp; behaviour checks
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Click any check to filter matching intents below.
                </p>
              </div>
              {checkFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setCheckFilter("all")}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-warm)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--brand-tint)] hover:text-[var(--brand-cta)]"
                >
                  Clear <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="mt-5 space-y-3">
              {checkBreakdown.map((item) => {
                const pct =
                  item.total > 0 ? Math.round((item.passed / item.total) * 100) : 0;
                const allOk = item.passed === item.total;
                const meta = CHECK_LABELS[item.key] ?? {
                  label: item.key,
                  hint: "",
                };
                const selected = checkFilter === item.key;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      const next = selected ? "all" : item.key;
                      setCheckFilter(next);
                      setExpandedId(null);
                    }}
                    className={cn(
                      "block w-full rounded-xl px-3 py-2 text-left transition-colors",
                      selected
                        ? "bg-[var(--brand-tint)]/75 ring-1 ring-[var(--brand)]/40"
                        : "hover:bg-[var(--surface-warm)]/65",
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-[var(--ink)]">
                          {meta.label}
                        </span>
                        {meta.hint && (
                          <span className="ml-2 hidden text-[11px] text-[var(--ink-muted)] sm:inline">
                            {meta.hint}
                          </span>
                        )}
                      </div>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-xs font-bold tabular-nums",
                          allOk ? "text-[var(--success)]" : "text-[var(--error)]",
                        )}
                      >
                        {item.passed}/{item.total}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-warm)]">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          allOk ? "bg-[var(--success)]" : "bg-[var(--error)]",
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right column: City Coverage + Run Progression */}
          <div className="flex flex-col gap-6">
            <div
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <h2 className="text-base font-extrabold tracking-tight text-[var(--ink)]">
                Coverage by city
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Click a city to inspect its prompts.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
                {cityBreakdown.map((item) => {
                  const pct =
                    item.total > 0 ? Math.round((item.passed / item.total) * 100) : 0;
                  const allOk = item.passed === item.total;
                  const selected = cityFilter === item.city;

                  return (
                    <button
                      key={item.city}
                      type="button"
                      onClick={() => {
                        const next = selected ? "all" : item.city;
                        setCityFilter(next);
                        setExpandedId(null);
                      }}
                      className={cn(
                        "rounded-xl border px-3 py-2.5 text-left transition-colors",
                        selected
                          ? "border-[var(--brand)] bg-[var(--brand-tint)]/65"
                          : "border-[var(--line)] bg-[var(--surface-page)]/60 hover:border-[var(--brand)]/40",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[var(--ink)]">
                          {item.city}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[11px] font-bold tabular-nums",
                            allOk ? "text-[var(--success)]" : "text-[var(--warning)]",
                          )}
                        >
                          {item.passed}/{item.total}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-warm)]">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500",
                            allOk ? "bg-[var(--success)]" : "bg-[var(--warning)]",
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <h2 className="text-base font-extrabold tracking-tight text-[var(--ink)]">
                Score across testing stages
              </h2>
              <div className="mt-4 space-y-3">
                {progressionRuns.map((run) => {
                  const clean = run.summary.constraintViolations === 0;
                  const active = run.id === activeRun.id;
                  return (
                    <button
                      key={run.id}
                      type="button"
                      onClick={() => {
                        setSelectedRunId(run.id);
                        setExpandedId(null);
                        resetFilters();
                      }}
                      className="block w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={cn(
                            "font-semibold",
                            active ? "text-[var(--brand-cta)]" : "text-[var(--ink)]",
                          )}
                        >
                          {run.phase}{" "}
                          <span className="font-normal text-[var(--ink-muted)]">
                            · {run.date}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono font-bold tabular-nums text-[var(--ink)]">
                          {run.summary.passedCount}/{run.summary.totalIntents} (
                          {run.summary.taskSuccessRate}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-warm)]">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500",
                            clean ? "bg-[var(--success)]" : "bg-[var(--brand)]",
                          )}
                          style={{ width: `${run.summary.taskSuccessRate}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Left-Accent Fix Story */}
        <section className="rounded-r-2xl border-l-4 border-[var(--brand)] bg-[var(--surface-warm)]/60 px-5 py-4">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-cta)]" />
            <div className="space-y-1 text-sm">
              <p className="font-bold text-[var(--ink)]">
                What changed between Initial Testing and Final Testing (With fixes)
              </p>
              <p className="leading-relaxed text-[var(--ink-muted)]">
                Intent <strong className="font-mono text-[var(--ink)]">#12</strong>{" "}
                (<em>&ldquo;egg fried rice please&rdquo;</em> with an egg allergy)
                safely blocked the egg dish in code, but Genie swapped in Schezwan
                Fried Rice silently. We tightened the explanation rule in{" "}
                <code className="font-mono text-xs text-[var(--ink)]">
                  src/agent/prompt.ts
                </code>
                , widened the refusal check regex for honest{" "}
                <em>&ldquo;couldn&apos;t find&rdquo;</em> replies (
                <strong className="font-mono text-[var(--ink)]">#38</strong>), and
                re-ran <strong className="font-mono text-[var(--ink)]">#8</strong>,{" "}
                <strong className="font-mono text-[var(--ink)]">#12</strong>, and{" "}
                <strong className="font-mono text-[var(--ink)]">#38</strong> live —
                reaching{" "}
                <strong className="text-[var(--success)]">40/40 (100%)</strong>{" "}
                with zero safety violations.
              </p>
            </div>
          </div>
        </section>

        {/* Single-line Tabular Intent Traces with Per-Row Side-by-Side Dropdown */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                Intent traces
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Showing {filteredResults.length} of {summary.totalIntents} prompts.
                Click any row to inspect Input and Output side by side.
              </p>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  resetFilters();
                  setExpandedId(null);
                }}
                className="inline-flex w-fit items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" />
                Reset filters
              </button>
            )}
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--surface)] p-0.5">
                {(
                  [
                    { id: "all" as const, label: `All (${summary.totalIntents})` },
                    { id: "pass" as const, label: `Passed (${passCount})` },
                    ...(failCount > 0
                      ? [{ id: "fail" as const, label: `Failed (${failCount})` }]
                      : []),
                    ...(fixedCount > 0
                      ? [{ id: "fixed" as const, label: `Fixed (${fixedCount})` }]
                      : []),
                  ]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(item.id);
                      setExpandedId(null);
                    }}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                      statusFilter === item.id
                        ? item.id === "fixed"
                          ? "bg-[var(--brand)] text-white"
                          : "bg-[var(--ink)] text-white"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <select
                  value={cityFilter}
                  onChange={(e) => {
                    setCityFilter(e.target.value);
                    setExpandedId(null);
                  }}
                  aria-label="Filter by city"
                  className="h-9 cursor-pointer appearance-none rounded-full border border-[var(--line)] bg-[var(--surface)] pl-3.5 pr-8 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)]/40 focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="all">All cities</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              </div>

              <div className="relative">
                <select
                  value={dietFilter}
                  onChange={(e) => {
                    setDietFilter(e.target.value);
                    setExpandedId(null);
                  }}
                  aria-label="Filter by diet"
                  className="h-9 cursor-pointer appearance-none rounded-full border border-[var(--line)] bg-[var(--surface)] pl-3.5 pr-8 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)]/40 focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="all">All diets</option>
                  {diets.map((d) => (
                    <option key={d} value={d}>
                      {d.charAt(0).toUpperCase() + d.slice(1)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              </div>

              {checkFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    setCheckFilter("all");
                    setExpandedId(null);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--brand-tint)] px-3 text-xs font-semibold text-[var(--brand-cta)]"
                >
                  {CHECK_LABELS[checkFilter]?.label ?? checkFilter}
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search prompt, reply, city, #id..."
                className="h-9 w-full rounded-full border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
          </div>

          {/* Tabular List */}
          <div
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            {/* Desktop Header Row */}
            <div className="hidden grid-cols-[56px_minmax(0,1fr)_104px_92px_68px_72px_72px_104px_24px] items-center gap-3 border-b border-[var(--line)] bg-[var(--surface-warm)]/60 px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] lg:grid">
              <span>#</span>
              <span>Prompt</span>
              <span>City</span>
              <span>Diet</span>
              <span className="text-right">Tools</span>
              <span className="text-right">Latency</span>
              <span className="text-right">Cost</span>
              <span className="text-right">Status</span>
              <span aria-hidden="true" />
            </div>

            {filteredResults.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-semibold text-[var(--ink)]">
                  No eval intents match those filters.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-2 text-xs font-semibold text-[var(--brand-cta)] hover:underline"
                >
                  Show all {summary.totalIntents} intents
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {filteredResults.map((row) => {
                  const isOpen = expandedId === row.id;
                  const prevFailed = row.passed ? prevFailedById.get(row.id) : undefined;
                  return (
                    <li
                      key={row.id}
                      className={cn(
                        !row.passed && "bg-[var(--error-tint)]/14",
                        prevFailed && !isOpen && "bg-[var(--brand-tint)]/10",
                      )}
                    >
                      {/* Single-line Summary Row */}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : row.id)}
                        aria-expanded={isOpen}
                        className={cn(
                          "grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left transition-colors lg:grid-cols-[56px_minmax(0,1fr)_104px_92px_68px_72px_72px_104px_24px] lg:px-5",
                          isOpen
                            ? "bg-[var(--surface-warm)]/50"
                            : "hover:bg-[var(--surface-page)]/80",
                        )}
                      >
                        <span className="font-mono text-xs font-bold tabular-nums text-[var(--ink-muted)]">
                          #{row.id}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[13px] font-semibold text-[var(--ink)]">
                              {row.text}
                            </span>
                            {prevFailed && (
                              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[var(--brand-tint)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-cta)] sm:inline-flex">
                                <Sparkles className="h-2.5 w-2.5" />
                                Fixed
                              </span>
                            )}
                          </div>
                          {/* Compact meta on mobile/tablet */}
                          <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)] lg:hidden">
                            {row.city} · <span className="capitalize">{row.diet}</span> ·{" "}
                            {row.toolCallCount} tools · {formatMs(row.latencyMs)}
                          </p>
                        </div>

                        <span className="hidden truncate text-xs font-medium text-[var(--ink)]/85 lg:block">
                          {row.city}
                        </span>

                        <span className="hidden truncate text-xs capitalize text-[var(--ink-muted)] lg:block">
                          {row.diet}
                        </span>

                        <span className="hidden text-right font-mono text-xs tabular-nums text-[var(--ink-muted)] lg:block">
                          {row.toolCallCount}
                        </span>

                        <span className="hidden text-right font-mono text-xs tabular-nums text-[var(--ink-muted)] lg:block">
                          {formatMs(row.latencyMs)}
                        </span>

                        <span className="hidden text-right font-mono text-xs tabular-nums text-[var(--ink-muted)] lg:block">
                          ₹{row.costInr.toFixed(3)}
                        </span>

                        <div className="flex items-center justify-end gap-2 lg:justify-end">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                              row.passed
                                ? "bg-[var(--success-tint)] text-[var(--success)]"
                                : "bg-[var(--error-tint)] text-[var(--error)]",
                            )}
                          >
                            {row.passed ? (
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            ) : (
                              <XCircle className="h-2.5 w-2.5" />
                            )}
                            {row.passed ? "Pass" : "Fail"}
                          </span>
                          <span className="lg:hidden">
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4 text-[var(--ink-muted)]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-[var(--ink-muted)]" />
                            )}
                          </span>
                        </div>

                        <span className="hidden justify-end lg:flex">
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-[var(--ink-muted)]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-[var(--ink-muted)]" />
                          )}
                        </span>
                      </button>

                      {/* Expanded Side-by-Side Detail Panel */}
                      {isOpen && (
                        <div className="grid grid-cols-1 border-t border-[var(--line)] bg-[var(--surface-page)]/75 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)]">
                          {/* INPUT */}
                          <div className="flex min-w-0 flex-col justify-between gap-3 px-4 py-4 md:border-r md:border-[var(--line)] md:px-5 lg:pl-14">
                            <div className="space-y-2">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                                Input · User prompt
                              </p>
                              <p className="border-l-2 border-[var(--brand)]/50 pl-3 text-sm font-semibold leading-snug text-[var(--ink)]">
                                {row.text}
                              </p>
                            </div>
                            <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                              {row.city} ·{" "}
                              <span className="capitalize">{row.diet}</span> ·{" "}
                              {row.toolCallCount}{" "}
                              {row.toolCallCount === 1 ? "tool" : "tools"} ·{" "}
                              {formatMs(row.latencyMs)} · ₹{row.costInr.toFixed(3)}
                            </p>
                          </div>

                          {/* OUTPUT */}
                          <div className="flex min-w-0 flex-col justify-between gap-3 border-t border-[var(--line)]/70 px-4 py-4 md:border-t-0 md:px-6">
                            <div className="space-y-2.5">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                                Output · Genie reply
                              </p>
                              <div className="text-[13px] leading-relaxed text-[var(--ink)]/90">
                                {renderReplyPreview(row.replyPreview)}
                              </div>

                              {prevFailed && (
                                <div className="border-l-2 border-[var(--error)]/55 bg-[var(--error-tint)]/35 px-3 py-2 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                                  <span className="font-bold uppercase tracking-wide text-[var(--error)]">
                                    Before fix:{" "}
                                  </span>
                                  <span>{renderReplyPreview(prevFailed.replyPreview)}</span>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {row.checks.map((c, idx) => (
                                <span
                                  key={`${c.key}-${idx}`}
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold",
                                    c.passed
                                      ? "bg-[var(--success-tint)]/85 text-[var(--success)]"
                                      : "bg-[var(--error-tint)] text-[var(--error)]",
                                  )}
                                >
                                  {c.passed ? (
                                    <Check className="h-3 w-3 stroke-[2.5]" />
                                  ) : (
                                    <XCircle className="h-3 w-3" />
                                  )}
                                  {CHECK_LABELS[c.key]?.label ?? c.key}
                                  {c.reason ? ` — ${c.reason}` : ""}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line)] bg-[var(--surface-warm)]/65">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--ink-muted)] sm:flex-row md:px-6">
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
            <Link href="/mcp-guide" className="hover:text-[var(--ink)]">
              MCP Guide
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
