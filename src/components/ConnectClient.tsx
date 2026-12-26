"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Plus,
  Server,
  ShieldCheck,
  Terminal,
  Trash2,
  Wrench,
} from "lucide-react";
import { Modal } from "./primitives";
import { useToast } from "./ToastProvider";
import type { ApiTokenMetadata } from "./types";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type SnippetTab = "claude" | "cursor" | "inspector";

const MCP_TOOLS: readonly { name: string; hint: string; guarded?: boolean }[] = [
  { name: "search_restaurants", hint: "Safe dishes & spots" },
  { name: "get_menu", hint: "Full filtered menu" },
  { name: "add_to_cart", hint: "Add dish by id" },
  { name: "update_cart", hint: "Set qty or remove" },
  { name: "view_cart", hint: "Cart & bill estimate" },
  { name: "preview_order", hint: "Lock bill & token", guarded: true },
  { name: "place_order", hint: "Needs confirm id", guarded: true },
  { name: "track_order", hint: "Live status & ETA" },
  { name: "cancel_order", hint: "Before dispatch" },
];

export function ConnectClient({ mcpUrl, appUrl }: { mcpUrl: string; appUrl: string }) {
  const { showToast } = useToast();
  const [tokens, setTokens] = useState<ApiTokenMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState("");
  const [creating, setCreating] = useState(false);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [tab, setTab] = useState<SnippetTab>("claude");
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const loadTokens = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/me/tokens", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { tokens: ApiTokenMetadata[] };
        setTokens(data.tokens);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await fetch("/api/me/tokens", { cache: "no-store" });
        if (!cancelled && res.ok) {
          const data = (await res.json()) as { tokens: ApiTokenMetadata[] };
          setTokens(data.tokens);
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

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast("Copy blocked by browser. Select and copy manually.", "info");
    }
  }

  async function handleCreateToken(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/me/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(label.trim() ? { label: label.trim() } : {}),
      });
      const json = (await res.json()) as { token?: string; error?: { message?: string } };
      if (!res.ok || !json.token) {
        showToast(json.error?.message ?? "Could not create a token.", "error");
        return;
      }
      setNewToken(json.token);
      setLabel("");
      await loadTokens();
    } catch {
      showToast("Could not create a token.", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke() {
    if (!revokeId) return;
    const res = await fetch(`/api/me/tokens/${encodeURIComponent(revokeId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setTokens((prev) => prev.filter((t) => t.id !== revokeId));
      showToast("Token revoked", "info");
    } else {
      showToast("Could not revoke token.", "error");
    }
    setRevokeId(null);
  }

  const activeTokens = tokens.filter((t) => !t.is_expired);
  const expiredTokens = tokens.filter((t) => Boolean(t.is_expired));

  const tokenPlaceholder = "<YOUR_TOKEN>";
  const snippets: Record<SnippetTab, string> = {
    claude: JSON.stringify(
      {
        mcpServers: {
          twiggy: {
            type: "http",
            url: mcpUrl,
            headers: {
              Authorization: `Bearer ${tokenPlaceholder}`,
            },
          },
        },
      },
      null,
      2,
    ),
    cursor: JSON.stringify(
      {
        mcpServers: {
          twiggy: {
            url: mcpUrl,
            headers: {
              Authorization: `Bearer ${tokenPlaceholder}`,
            },
          },
        },
      },
      null,
      2,
    ),
    inspector: `npx @modelcontextprotocol/inspector --cli ${mcpUrl} --transport http --method tools/list --header "Authorization: Bearer ${tokenPlaceholder}"`,
  };

  const curlExample = `curl -X POST ${appUrl}/api/eval/token \\
  -H "Content-Type: application/json" \\
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'`;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10 pt-3 sm:pt-5">
      {/* Simple page header matching Cart & Orders */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/home"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
            Connect an assistant
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Order from Claude Code, Cursor, or MCP Inspector using a personal
            bearer token.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
            9 tools · HTTP
          </span>
          <Link
            href="/profile"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--brand-tint)] px-3.5 text-xs font-semibold text-[var(--brand-cta)] transition-colors hover:bg-[var(--brand)] hover:text-white"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Profile rules
          </Link>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left column */}
        <div className="min-w-0 space-y-5">
          {/* MCP Server Endpoint */}
          <section
            className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--ink)]">
                  MCP server endpoint
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Send{" "}
                  <code className="font-mono text-[11px] font-medium text-[var(--ink)]">
                    Authorization: Bearer &lt;token&gt;
                  </code>{" "}
                  with every request.
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Streamable HTTP
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[var(--surface-warm)] py-1.5 pl-3.5 pr-1.5">
              <Server className="h-4 w-4 shrink-0 text-[var(--brand-cta)]" />
              <code className="min-w-0 flex-1 truncate font-mono text-xs font-semibold text-[var(--ink)] sm:text-sm">
                {mcpUrl}
              </code>
              <button
                type="button"
                onClick={() => void copyText("url", mcpUrl)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors",
                  copiedKey === "url"
                    ? "bg-[var(--success)] text-white"
                    : "bg-[var(--ink)] text-white hover:bg-[var(--brand)]",
                )}
              >
                {copiedKey === "url" ? (
                  <>
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy URL
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Personal Tokens */}
          <section
            className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--ink)]">
                  Personal tokens
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Private bearer keys for external assistants. Genie chat tokens
                  stay hidden.
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                  activeTokens.length > 0
                    ? "bg-[var(--success-tint)] text-[var(--success)]"
                    : "bg-[var(--surface-warm)] text-[var(--ink-muted)]",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    activeTokens.length > 0
                      ? "bg-[var(--success)]"
                      : "bg-[var(--ink-muted)]",
                  )}
                />
                {activeTokens.length} active
              </span>
            </div>

            <form
              onSubmit={handleCreateToken}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Token name (e.g. Cursor laptop)"
                className="h-10 flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={creating}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:bg-[var(--brand-disabled)] disabled:text-[var(--ink-muted)]"
              >
                <Plus className="h-4 w-4" />
                {creating ? "Creating..." : "Create token"}
              </button>
            </form>

            {newToken && (
              <div className="space-y-2 rounded-xl bg-[var(--warning-tint)] p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--warning)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Copy this token now — it won&apos;t be shown again.
                </p>
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-[var(--surface)] px-3 py-2 font-mono text-xs text-[var(--ink)]">
                    {newToken}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyText("newToken", newToken)}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-3 text-xs font-semibold transition-colors",
                      copiedKey === "newToken"
                        ? "bg-[var(--success)] text-white"
                        : "bg-[var(--ink)] text-white hover:bg-[var(--brand)]",
                    )}
                  >
                    {copiedKey === "newToken" ? (
                      <>
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <div className="animate-skeleton h-14 rounded-xl bg-[var(--blocked-tint)]" />
            ) : activeTokens.length === 0 && expiredTokens.length === 0 ? (
              <p className="border-t border-[var(--line)] pt-4 text-center text-sm text-[var(--ink-muted)]">
                No personal tokens yet. Create one above to connect an
                assistant.
              </p>
            ) : (
              <div className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
                {activeTokens.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <KeyRound className="h-4 w-4 shrink-0 text-[var(--success)]" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold text-[var(--ink)]">
                            {t.label ?? "Personal token"}
                          </p>
                          <span className="shrink-0 text-[11px] font-semibold text-[var(--success)]">
                            Active
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                          Created {formatDate(t.created_at)} · Expires{" "}
                          {formatDate(t.expires_at)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevokeId(t.id)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--error)] transition-colors hover:bg-[var(--error-tint)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Revoke
                    </button>
                  </div>
                ))}

                {expiredTokens.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm opacity-75"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <KeyRound className="h-4 w-4 shrink-0 text-[var(--blocked)]" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-medium text-[var(--ink-muted)] line-through">
                            {t.label ?? "Personal token"}
                          </p>
                          <span className="shrink-0 text-[11px] font-semibold text-[var(--blocked)]">
                            Expired
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                          Expired {formatDate(t.expires_at)} · blocked
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevokeId(t.id)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:bg-[var(--error-tint)] hover:text-[var(--error)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Setup Snippets */}
          <section
            className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-bold text-[var(--ink)]">
                Client setup snippets
              </h2>

              <div className="inline-flex w-fit items-center gap-1">
                {(
                  [
                    { id: "claude", label: "Claude Code" },
                    { id: "cursor", label: "Cursor" },
                    { id: "inspector", label: "Inspector" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold transition-colors",
                      tab === item.id
                        ? "bg-[var(--ink)] text-white"
                        : "text-[var(--ink-muted)] hover:bg-[var(--surface-warm)] hover:text-[var(--ink)]",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl bg-[var(--ink)] text-white">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-white/60">
                    {tab === "inspector" ? "shell" : "json"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(`snip-${tab}`, snippets[tab])}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md bg-white/10 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/20"
                  >
                    {copiedKey === `snip-${tab}` ? (
                      <>
                        <Check className="h-3 w-3 stroke-[2.5]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-w-full overflow-x-auto p-4 font-mono text-xs leading-relaxed text-white/90">
                  {snippets[tab]}
                </pre>
            </div>
          </section>
        </div>

        {/* Right sticky column */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20">
          {/* 9 MCP tools card */}
          <div
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--surface-warm)]/65 px-5 py-3.5">
              <Wrench className="h-4 w-4 text-[var(--brand-cta)]" />
              <h2 className="text-sm font-bold text-[var(--ink)]">
                Available tools ({MCP_TOOLS.length})
              </h2>
            </div>
            <ul className="divide-y divide-[var(--line)] px-4">
              {MCP_TOOLS.map((tool) => (
                <li
                  key={tool.name}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold text-[var(--ink)]">
                      {tool.name}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {tool.hint}
                    </p>
                  </div>
                  {tool.guarded && (
                    <span className="shrink-0 rounded-full bg-[var(--brand-tint)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-cta)]">
                      Guarded
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Eval token endpoint */}
          <div
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] bg-[var(--surface-warm)]/65 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[var(--ink-muted)]" />
                <h2 className="text-sm font-bold text-[var(--ink)]">
                  Test token endpoint
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void copyText("curl", curlExample)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand-cta)]"
              >
                {copiedKey === "curl" ? (
                  <>
                    <Check className="h-3 w-3 text-[var(--success)]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <div className="p-4">
              <pre className="overflow-x-auto rounded-xl bg-[var(--ink)] p-3.5 font-mono text-[11px] leading-relaxed text-white/90">
                {curlExample}
              </pre>
            </div>
          </div>
        </aside>
      </div>

      <Modal
        open={Boolean(revokeId)}
        title="Revoke this token?"
        onClose={() => setRevokeId(null)}
      >
        <p className="text-sm text-[var(--ink-muted)]">
          Any assistant using this token will stop working right away.
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setRevokeId(null)}
            className="h-10 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleRevoke()}
            className="h-10 rounded-xl bg-[var(--error)] px-4 text-sm font-semibold text-white hover:opacity-95"
          >
            Revoke token
          </button>
        </div>
      </Modal>
    </div>
  );
}
