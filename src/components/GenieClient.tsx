"use client";

import React, { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import { useCart } from "./CartContext";
import {
  BillSummary,
  CoverBlock,
  SpiceDots,
  StatusTimeline,
  VegMark,
} from "./primitives";
import type { ApiDishSummary, ApiOrder, ApiPreviewResponse } from "./types";
import { formatMinutes, formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";

const TOOL_LABELS: Readonly<Record<string, string>> = {
  search_restaurants: "Searching restaurants",
  get_menu: "Reading menu",
  add_to_cart: "Adding to cart",
  update_cart: "Updating cart",
  view_cart: "Checking cart",
  preview_order: "Preparing preview",
  place_order: "Placing order",
  track_order: "Checking order status",
  cancel_order: "Cancelling order",
};

const MUTATING_TOOLS = new Set([
  "add_to_cart",
  "update_cart",
  "place_order",
  "cancel_order",
]);

const STARTER_CHIPS = [
  "Something spicy under ₹300",
  "Veg dinner for two",
  "Where is my order?",
  "Mujhe kuch meetha chahiye",
] as const;

interface ToolPartShape {
  type: string;
  toolCallId?: string;
  toolName?: string;
  state?: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
}

function getToolNameFromPart(part: ToolPartShape): string | null {
  if (part.toolName) return part.toolName;
  if (part.type.startsWith("tool-")) return part.type.slice(5);
  return null;
}

function parseMcpOutput(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  if (rec.structuredContent && typeof rec.structuredContent === "object") {
    return rec.structuredContent as Record<string, unknown>;
  }
  if (Array.isArray(rec.content)) {
    const firstText = rec.content.find(
      (c): c is { type: string; text: string } =>
        typeof c === "object" &&
        c !== null &&
        (c as { type?: string }).type === "text" &&
        typeof (c as { text?: unknown }).text === "string",
    );
    if (firstText) {
      try {
        return JSON.parse(firstText.text) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
  }
  return rec;
}

function ToolChip({ part }: { part: ToolPartShape }) {
  const [open, setOpen] = useState(false);
  const name = getToolNameFromPart(part) ?? "tool";
  const label = TOOL_LABELS[name] ?? name;
  const isError =
    part.state === "output-error" ||
    Boolean(
      part.output &&
        typeof part.output === "object" &&
        (part.output as { isError?: boolean }).isError,
    );
  const isDone = part.state === "output-available" || isError;

  return (
    <div className="inline-block max-w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
          isError
            ? "border-[var(--error)]/30 bg-[var(--error-tint)] text-[var(--error)]"
            : isDone
              ? "border-[var(--success)]/30 bg-[var(--success-tint)] text-[var(--success)]"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]",
        )}
      >
        {isError ? (
          <XCircle className="h-3.5 w-3.5 shrink-0" />
        ) : isDone ? (
          <Check className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        )}
        <span>{label}</span>
        {open ? (
          <ChevronUp className="h-3 w-3 opacity-70" />
        ) : (
          <ChevronDown className="h-3 w-3 opacity-70" />
        )}
      </button>

      {open && (
        <pre className="mt-2 max-h-48 max-w-md overflow-auto rounded-xl border border-[var(--line)] bg-[var(--surface-warm)] p-3 font-mono text-xs text-[var(--ink)]">
          {JSON.stringify(
            {
              tool: name,
              args: part.input ?? {},
              result: part.errorText ?? parseMcpOutput(part.output) ?? part.output ?? "running...",
            },
            null,
            2,
          )}
        </pre>
      )}
    </div>
  );
}

export function GenieClient({
  initialQuery = "",
  usualsLine,
}: {
  initialQuery?: string;
  usualsLine?: string | null;
}) {
  const { addDish, refreshCart, refreshActiveOrder } = useCart();
  const [input, setInput] = useState(initialQuery);
  const lastRefreshedCountRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const { messages, sendMessage, stop, status, error } = useChat({
    transport: new DefaultChatTransport({ api: "/api/genie/chat" }),
  });

  const isStreaming = status === "submitted" || status === "streaming";

  // Refresh live cart panel whenever a mutating tool completes
  useEffect(() => {
    let completedMutating = 0;
    for (const msg of messages) {
      if (msg.role !== "assistant") continue;
      for (const rawPart of msg.parts ?? []) {
        const part = rawPart as unknown as ToolPartShape;
        const toolName = getToolNameFromPart(part);
        if (
          toolName &&
          MUTATING_TOOLS.has(toolName) &&
          part.state === "output-available"
        ) {
          completedMutating += 1;
        }
      }
    }
    if (completedMutating > lastRefreshedCountRef.current) {
      lastRefreshedCountRef.current = completedMutating;
      void refreshCart();
      void refreshActiveOrder();
    }
  }, [messages, refreshCart, refreshActiveOrder]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  function handleSend(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;
    setInput("");
    void sendMessage({ text: trimmed });
  }

  function handleApprovePlace() {
    if (isStreaming) return;
    void sendMessage(
      { text: "Yes, place order" },
      { body: { action: "approve_place_order" } },
    );
  }

  function renderRichToolCards(part: ToolPartShape, key: string) {
    const name = getToolNameFromPart(part);
    if (!name || part.state !== "output-available") return null;
    const data = parseMcpOutput(part.output);
    if (!data || data.error) return null;

    if (name === "search_restaurants") {
      const rests = Array.isArray(data.restaurants)
        ? (data.restaurants as {
            id: string;
            name: string;
            matching_dishes: ApiDishSummary[];
          }[])
        : [];
      const hidden = data.hidden as
        | { by_allergen?: number; by_diet?: number }
        | undefined;
      const hiddenTotal = (hidden?.by_allergen ?? 0) + (hidden?.by_diet ?? 0);

      const cards: { restId: string; restName: string; dish: ApiDishSummary }[] = [];
      for (const r of rests) {
        for (const d of r.matching_dishes ?? []) {
          if (cards.length < 3) {
            cards.push({ restId: r.id, restName: r.name, dish: d });
          }
        }
      }

      return (
        <div key={key} className="space-y-2">
          {hiddenTotal > 0 && (
            <p className="rounded-full bg-[var(--surface-warm)] px-3 py-1 text-center text-xs text-[var(--ink-muted)]">
              I left out {hiddenTotal} {hiddenTotal === 1 ? "dish" : "dishes"} for
              your diet or allergens.
            </p>
          )}
          {cards.length > 0 && (
            <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
              {cards.map(({ restId, restName, dish }) => (
                <div
                  key={dish.id}
                  className="w-60 shrink-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <div className="flex items-start gap-2.5">
                    <CoverBlock
                      id={`${restId}-${dish.id}`}
                      cuisine={dish.base_name}
                      ratio="square"
                      className="h-14 w-14"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <VegMark type={dish.veg_type} />
                        <p className="truncate text-sm font-semibold text-[var(--ink)]">
                          {dish.name}
                        </p>
                      </div>
                      <p className="truncate text-xs text-[var(--ink-muted)]">
                        {restName}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-xs">
                        <span className="font-semibold tabular-nums">
                          {formatRupees(dish.price)}
                        </span>
                        <SpiceDots level={dish.spice_level} />
                        <span className="text-[var(--ink-muted)]">
                          {formatMinutes(dish.eta_minutes)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await addDish(dish.id, 1, false);
                    }}
                    className="mt-3 flex h-10 w-full items-center justify-center rounded-[10px] border border-[var(--brand)] text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand-tint)]"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (name === "preview_order" && typeof data.confirmation_id === "string") {
      const preview = data as unknown as ApiPreviewResponse;
      return (
        <div
          key={key}
          className="rounded-2xl border border-[var(--line)] border-t-2 border-t-[var(--brand)] bg-[var(--surface)] p-4 space-y-3"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[var(--ink)]">
              {preview.restaurant.name}
            </h3>
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              {formatMinutes(preview.eta_minutes)}
            </span>
          </div>
          <ul className="divide-y divide-[var(--line)] text-sm">
            {preview.lines.map((l) => (
              <li key={l.dish_id} className="flex justify-between py-1.5">
                <span>
                  {l.quantity} × {l.dish_name}
                </span>
                <span className="tabular-nums font-medium">
                  {formatRupees(l.unit_price * l.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <BillSummary
            subtotal={preview.bill.subtotal}
            deliveryCharge={preview.bill.deliveryCharge}
            tax={preview.bill.tax}
            total={preview.bill.total}
          />
          <p className="text-xs text-[var(--ink-muted)]">
            Deliver to: <strong className="text-[var(--ink)]">{preview.delivery_address}</strong>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleApprovePlace}
              className="flex h-11 flex-1 items-center justify-center rounded-[10px] bg-[var(--brand)] text-sm font-semibold text-white hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
            >
              Place order · {formatRupees(preview.bill.total)}
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() => setInput("Please change ")}
              className="flex h-11 items-center justify-center rounded-[10px] px-4 text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand-tint)]"
            >
              Change
            </button>
          </div>
        </div>
      );
    }

    if (
      (name === "place_order" || name === "track_order") &&
      typeof data.display_number === "string"
    ) {
      const order = data as unknown as ApiOrder;
      return (
        <div
          key={key}
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-[var(--ink-muted)]">
              {order.display_number} · {order.restaurant_name}
            </span>
            <span className="text-xs font-semibold tabular-nums">
              {formatRupees(order.bill.total)}
            </span>
          </div>
          <StatusTimeline status={order.status} history={order.history} compact />
        </div>
      );
    }

    return null;
  }

  return (
    <div className="flex min-h-[calc(100vh-11rem)] flex-col justify-between gap-4 lg:min-h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--brand-tint)] text-[var(--brand)]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-lg font-bold leading-tight text-[var(--ink)]">
              Genie
            </h1>
            <p className="text-xs text-[var(--ink-muted)]">
              English or Hinglish · Every order needs your confirmation
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div
        className="flex-1 space-y-4 overflow-y-auto pr-1"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <div className="space-y-4 py-8">
            <p className="text-center text-sm text-[var(--ink-muted)]">
              {usualsLine
                ? `Welcome back! Want your usual (${usualsLine})?`
                : "Tell Genie what you feel like eating."}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {STARTER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSend(chip)}
                  className="inline-flex h-10 items-center rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg: UIMessage) => {
          const isUser = msg.role === "user";
          const parts = msg.parts ?? [];

          if (isUser) {
            const text = parts
              .filter((p) => p.type === "text")
              .map((p) => (p as { text: string }).text)
              .join("");
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-[var(--brand-tint)] px-4 py-2.5 text-sm text-[var(--ink)]">
                  {text}
                </div>
              </div>
            );
          }

          const toolParts = parts.filter((p) => {
            const tp = p as unknown as ToolPartShape;
            return tp.type === "dynamic-tool" || tp.type.startsWith("tool-");
          }) as unknown as ToolPartShape[];

          const textParts = parts.filter((p) => p.type === "text") as {
            text: string;
          }[];
          const text = textParts.map((p) => p.text).join("");

          return (
            <div key={msg.id} className="max-w-[92%] space-y-2.5">
              {toolParts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {toolParts.map((tp, idx) => (
                    <ToolChip key={tp.toolCallId ?? `${msg.id}-t-${idx}`} part={tp} />
                  ))}
                </div>
              )}

              {text && (
                <div className="flex items-start gap-2">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-tint)] text-[var(--brand)]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div className="rounded-2xl rounded-bl-sm bg-[var(--surface-warm)] px-4 py-2.5 text-sm leading-relaxed text-[var(--ink)] whitespace-pre-wrap">
                    {text}
                  </div>
                </div>
              )}

              {toolParts.map((tp, idx) =>
                renderRichToolCards(tp, `${msg.id}-card-${idx}`),
              )}
            </div>
          );
        })}

        {isStreaming && messages[messages.length - 1]?.role === "user" && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-[var(--surface-warm)] px-4 py-2.5 text-sm text-[var(--ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
            Thinking...
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--error-tint)] px-4 py-3 text-sm text-[var(--error)]"
          >
            <span>
              Genie is busy right now. Please try again in a moment.
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(input);
        }}
        className="sticky bottom-14 flex items-center gap-2 bg-[var(--surface)] pt-2 lg:bottom-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Genie what to order..."
          aria-label="Message Genie"
          className="h-12 flex-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-4 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={() => stop()}
            aria-label="Stop generating"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[var(--ink)] text-white"
          >
            <Square className="h-4 w-4 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[var(--brand)] text-white transition-colors hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </form>
    </div>
  );
}
