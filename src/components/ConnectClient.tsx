"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import { Modal } from "./primitives";
import { useToast } from "./ToastProvider";
import type { ApiTokenMetadata } from "./types";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type SnippetTab = "claude" | "cursor" | "inspector";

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
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--ink)]">
          Connect an assistant
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          Use your personal bearer token to order from Claude Code, Cursor, or
          MCP Inspector. Assistants using your token follow your{" "}
          <Link href="/profile" className="font-medium text-[var(--brand)] hover:underline">
            saved profile
          </Link>
          .
        </p>
      </div>

      {/* MCP URL */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <label className="mb-1.5 block text-sm font-semibold text-[var(--ink)]">
          MCP Server URL
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            readOnly
            value={mcpUrl}
            className="h-11 flex-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface-warm)] px-3 font-mono text-sm text-[var(--ink)]"
          />
          <button
            type="button"
            onClick={() => void copyText("url", mcpUrl)}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-[10px] border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
          >
            {copiedKey === "url" ? (
              <>
                <Check className="h-4 w-4 text-[var(--success)]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy
              </>
            )}
          </button>
        </div>
      </section>

      {/* Create Token */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
        <h2 className="text-lg font-semibold text-[var(--ink)]">
          Personal tokens
        </h2>

        <form onSubmit={handleCreateToken} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Token name (e.g. Cursor laptop)"
            className="h-11 flex-1 rounded-[10px] border border-[var(--line)] px-3 text-sm text-[var(--ink)]"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--brand)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
          >
            <Plus className="h-4 w-4" />
            {creating ? "Creating..." : "Create token"}
          </button>
        </form>

        {newToken && (
          <div className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-tint)] p-4">
            <p className="text-xs font-semibold text-[var(--warning)]">
              Copy this token now. It cannot be shown again.
            </p>
            <div className="mt-2 flex gap-2">
              <code className="flex-1 overflow-x-auto rounded-lg bg-[var(--surface)] px-3 py-2 font-mono text-xs text-[var(--ink)]">
                {newToken}
              </code>
              <button
                type="button"
                onClick={() => void copyText("newToken", newToken)}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)]"
              >
                {copiedKey === "newToken" ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="animate-skeleton h-16 rounded-xl bg-[var(--blocked-tint)]" />
        ) : tokens.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">
            No tokens yet. Create one to connect an assistant.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
            {tokens.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--ink)]">
                    {t.label ?? "Personal token"}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Created {formatDate(t.created_at)} · Expires{" "}
                    {formatDate(t.expires_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRevokeId(t.id)}
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-[10px] px-3 text-xs font-semibold text-[var(--error)] hover:bg-[var(--error-tint)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Setup Snippets */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--ink)]">
          Client setup snippets
        </h2>
        <div className="flex gap-2">
          {(["claude", "cursor", "inspector"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                "inline-flex h-9 items-center rounded-full border px-3.5 text-xs font-semibold capitalize",
                tab === t
                  ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
                  : "border-[var(--line)] text-[var(--ink-muted)]",
              )}
            >
              {t === "inspector" ? "MCP Inspector" : t}
            </button>
          ))}
        </div>
        <div className="relative">
          <pre className="overflow-x-auto rounded-xl bg-[var(--surface-warm)] p-4 font-mono text-xs text-[var(--ink)]">
            {snippets[tab]}
          </pre>
          <button
            type="button"
            onClick={() => void copyText(`snip-${tab}`, snippets[tab])}
            className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--line)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
          >
            <Copy className="h-3.5 w-3.5" />
            {copiedKey === `snip-${tab}` ? "Copied" : "Copy snippet"}
          </button>
        </div>
      </section>

      {/* Eval token curl example */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--ink)]">
          Test token endpoint
        </h2>
        <pre className="overflow-x-auto rounded-xl bg-[var(--surface-warm)] p-4 font-mono text-xs text-[var(--ink)]">
          {curlExample}
        </pre>
        <button
          type="button"
          onClick={() => void copyText("curl", curlExample)}
          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--line)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
        >
          <Copy className="h-3.5 w-3.5" />
          {copiedKey === "curl" ? "Copied" : "Copy curl"}
        </button>
      </section>

      <Modal
        open={Boolean(revokeId)}
        title="Revoke this token?"
        onClose={() => setRevokeId(null)}
      >
        <p className="text-sm text-[var(--ink-muted)]">
          Any assistant using this token will stop working right away.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setRevokeId(null)}
            className="h-11 rounded-[10px] border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleRevoke()}
            className="h-11 rounded-[10px] bg-[var(--error)] px-4 text-sm font-semibold text-white"
          >
            Revoke token
          </button>
        </div>
      </Modal>
    </div>
  );
}
