"use client";

import React, { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Loader2,
  Mic,
  Send,
  ShoppingBag,
  Sparkles,
  Square,
  Timer,
  Users,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useCart } from "./CartContext";
import { CartPanel } from "./Cards";
import {
  BillSummary,
  StatusTimeline,
  VegMark,
} from "./primitives";
import type { ApiDishSummary, ApiOrder, ApiPreviewResponse } from "./types";
import { normalizeAudioMime } from "@/domain/voice";
import { assignUniqueDishImages, getDishImage } from "@/lib/food-images";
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
  create_group_order: "Creating group link",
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

function GroupLinkCard({
  restaurantName,
  sharePath,
  shareUrl,
  copiedCount,
}: {
  restaurantName: string;
  sharePath: string;
  shareUrl: string;
  copiedCount: number;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const target = shareUrl || `${window.location.origin}${sharePath}`;
    await navigator.clipboard.writeText(target);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-tint)] text-[var(--brand)]">
          <Users className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[var(--ink)]">
            Group order link ready · {restaurantName}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            {copiedCount > 0
              ? `Your ${copiedCount} ${copiedCount === 1 ? "item is" : "items are"} already inside. `
              : ""}
            Share this link with friends (valid for 3 hours).
          </p>
        </div>
      </div>
      <div className="truncate rounded-lg bg-[var(--surface-warm)] px-3 py-2 font-mono text-xs text-[var(--ink-muted)]">
        {shareUrl || sharePath}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[var(--brand)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Link copied" : "Copy link"}
        </button>
        <Link
          href={sharePath}
          className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)]"
        >
          <ExternalLink className="h-4 w-4" />
          Open group order
        </Link>
      </div>
    </div>
  );
}

function FormattedGenieText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-[var(--ink)]">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        const isBullet = /^[-*•]\s+/.test(trimmed);
        const content = isBullet ? trimmed.replace(/^[-*•]\s+/, "") : trimmed;
        const segments = content.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
        const rendered = segments.map((seg, j) =>
          seg.startsWith("**") && seg.endsWith("**") ? (
            <strong key={j} className="font-semibold text-[var(--ink)]">
              {seg.slice(2, -2)}
            </strong>
          ) : (
            <React.Fragment key={j}>{seg}</React.Fragment>
          ),
        );
        return isBullet ? (
          <div key={i} className="flex items-start gap-2 pl-1">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--ink-muted)]" />
            <span>{rendered}</span>
          </div>
        ) : (
          <p key={i}>{rendered}</p>
        );
      })}
    </div>
  );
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
          "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
          isError
            ? "border-[var(--error)]/40 bg-[var(--error-tint)] text-[var(--error)]"
            : isDone
              ? "border-[var(--rating-green)]/40 bg-[var(--surface)] text-[var(--rating-green)]"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]",
        )}
      >
        {isError ? (
          <XCircle className="h-3.5 w-3.5 shrink-0" />
        ) : isDone ? (
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--rating-green)]">
            <Check className="h-2.5 w-2.5" />
          </span>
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

function collectToolAmounts(parts: readonly ToolPartShape[]): number[] {
  const nums = new Set<number>();
  const walk = (val: unknown) => {
    if (typeof val === "number" && Number.isFinite(val)) {
      nums.add(Math.round(val));
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) walk(item);
      return;
    }
    if (val && typeof val === "object") {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (
          k.includes("price") ||
          k.includes("total") ||
          k.includes("charge") ||
          k.includes("tax") ||
          k.includes("limit") ||
          k === "overBy"
        ) {
          walk(v);
        } else if (v && typeof v === "object") {
          walk(v);
        }
      }
    }
  };
  for (const part of parts) {
    if (part.state === "output-available") {
      walk(parseMcpOutput(part.output));
    }
  }
  return Array.from(nums);
}

export function GenieClient({
  initialQuery = "",
  usualsLine,
  weatherHeadline,
  voiceEnabled = false,
}: {
  initialQuery?: string;
  usualsLine?: string | null;
  weatherHeadline?: string | null;
  voiceEnabled?: boolean;
}) {
  const { addDish, setQuantity, refreshCart, refreshActiveOrder, cart, busyDishId } = useCart();
  const [input, setInput] = useState(initialQuery);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [hasMicSupport, setHasMicSupport] = useState(false);

  const lastRefreshedCountRef = useRef(0);
  const lastSpokenMsgIdRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const supported =
      voiceEnabled &&
      typeof window !== "undefined" &&
      typeof window.MediaRecorder !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);
    const saved =
      typeof window !== "undefined"
        ? window.localStorage.getItem("twiggy_speak_replies")
        : null;
    queueMicrotask(() => {
      if (!active) return;
      setHasMicSupport(supported);
      if (saved === "1") setSpeakReplies(true);
    });
    return () => {
      active = false;
    };
  }, [voiceEnabled]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      audioRef.current?.pause();
    };
  }, []);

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

  async function playSummary(msgId: string, fullText: string, toolParts: ToolPartShape[]) {
    if (!voiceEnabled) return;
    if (playingMsgId === msgId) {
      audioRef.current?.pause();
      setPlayingMsgId(null);
      return;
    }
    setVoiceError(null);
    let speechText = fullText.replace(/\*\*/g, "").slice(0, 320);

    // When a preview_order tool succeeded in this turn, always speak the exact
    // verified dishes, quantities, restaurant name, and final bill.
    const previewPart = [...toolParts]
      .reverse()
      .find(
        (tp) =>
          getToolNameFromPart(tp) === "preview_order" &&
          tp.state === "output-available",
      );
    const previewData = previewPart
      ? (parseMcpOutput(previewPart.output) as ApiPreviewResponse | null)
      : null;
    if (
      previewData &&
      typeof previewData.confirmation_id === "string" &&
      Array.isArray(previewData.lines) &&
      previewData.lines.length > 0
    ) {
      const itemsSpoken = previewData.lines
        .map((l) => `${l.quantity} ${l.dish_name}`)
        .join(", ");
      speechText = `You are ordering ${itemsSpoken} from ${previewData.restaurant.name}. Your final bill is ₹${previewData.bill.total}. Confirm to place your order.`;
    }

    try {
      const res = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: speechText,
          allowed_amounts: collectToolAmounts(toolParts),
          fallback_item_count: cart?.lines.length ?? 0,
          fallback_total: cart?.bill.total ?? 0,
        }),
      });
      if (!res.ok) {
        setVoiceError("Voice unavailable");
        return;
      }
      const data = (await res.json()) as {
        audio_base64: string;
        mime_type: string;
      };
      audioRef.current?.pause();
      const audio = new Audio(`data:${data.mime_type};base64,${data.audio_base64}`);
      audioRef.current = audio;
      setPlayingMsgId(msgId);
      audio.onended = () => setPlayingMsgId(null);
      audio.onerror = () => {
        setPlayingMsgId(null);
        setVoiceError("Voice unavailable");
      };
      await audio.play();
    } catch {
      setPlayingMsgId(null);
      setVoiceError("Voice unavailable");
    }
  }

  // Auto-speak the latest completed assistant reply only when the switch is on.
  useEffect(() => {
    if (!speakReplies || !voiceEnabled || isStreaming) return;
    const last = [...messages].reverse().find((m) => m.role === "assistant");
    if (!last || last.id === lastSpokenMsgIdRef.current) return;
    const parts = last.parts ?? [];
    const text = parts
      .filter((p) => p.type === "text")
      .map((p) => (p as { text: string }).text)
      .join("")
      .trim();
    if (!text) return;
    const toolParts = parts.filter((p) => {
      const tp = p as unknown as ToolPartShape;
      return tp.type === "dynamic-tool" || tp.type.startsWith("tool-");
    }) as unknown as ToolPartShape[];
    lastSpokenMsgIdRef.current = last.id;
    const t = window.setTimeout(() => {
      void playSummary(last.id, text, toolParts);
    }, 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, isStreaming, speakReplies, voiceEnabled]);

  function stopRecording() {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  async function toggleRecording() {
    setVoiceError(null);
    if (isRecording) {
      stopRecording();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const { mimeType, filename } = normalizeAudioMime(recorder.mimeType);
        const blob = new Blob(recordChunksRef.current, { type: mimeType });
        if (blob.size === 0) return;
        setIsTranscribing(true);
        try {
          const form = new FormData();
          form.append("file", blob, filename);
          form.append("language_code", "hi-IN");
          const res = await fetch("/api/voice/stt", { method: "POST", body: form });
          if (!res.ok) {
            setVoiceError("Voice unavailable right now. You can type instead.");
            return;
          }
          const data = (await res.json()) as { transcript?: string };
          const text = (data.transcript ?? "").trim();
          if (!text) {
            setVoiceError("I did not catch that. Try again.");
          } else {
            setInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
          }
        } catch {
          setVoiceError("Voice unavailable right now. You can type instead.");
        } finally {
          setIsTranscribing(false);
          setRecordSeconds(0);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s + 1 >= 30) {
            stopRecording();
            return 30;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setVoiceError("Microphone access is off. You can type instead.");
      setIsRecording(false);
    }
  }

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

  function renderRichToolCards(
    part: ToolPartShape,
    key: string,
    replyText: string,
    isMsgStreaming: boolean,
  ) {
    const name = getToolNameFromPart(part);
    if (!name || part.state !== "output-available") return null;
    const data = parseMcpOutput(part.output);
    if (!data || data.error) return null;

    if (name === "search_restaurants" || name === "get_menu") {
      // Wait for Genie's text reply to finish streaming before revealing dish images,
      // so text always loads first and cards match the exact sequence in the text.
      if (isMsgStreaming) return null;
      const hiddenTotal =
        name === "search_restaurants"
          ? ((data.hidden as { by_allergen?: number; by_diet?: number } | undefined)
              ?.by_allergen ?? 0) +
            ((data.hidden as { by_allergen?: number; by_diet?: number } | undefined)
              ?.by_diet ?? 0)
          : typeof data.hidden_count === "number"
            ? data.hidden_count
            : 0;

      const rawCandidates: { restName: string; dish: ApiDishSummary }[] = [];
      if (name === "search_restaurants") {
        const queryArg =
          typeof (part.input as { query?: unknown } | undefined)?.query === "string"
            ? (part.input as { query: string }).query.trim().toLowerCase()
            : "";
        const rests = Array.isArray(data.restaurants)
          ? (data.restaurants as {
              id: string;
              name: string;
              matching_dishes: ApiDishSummary[];
            }[])
          : [];
        const allFromSearch: { restName: string; dish: ApiDishSummary }[] = [];
        for (const r of rests) {
          for (const d of r.matching_dishes ?? []) {
            allFromSearch.push({ restName: r.name, dish: d });
          }
        }
        const directMatches = queryArg
          ? allFromSearch.filter(({ dish }) =>
              `${dish.name} ${dish.base_name}`.toLowerCase().includes(queryArg),
            )
          : [];
        rawCandidates.push(
          ...(directMatches.length > 0 ? directMatches : allFromSearch),
        );
      } else {
        const restName =
          typeof (data.restaurant as { name?: unknown } | undefined)?.name === "string"
            ? (data.restaurant as { name: string }).name
            : "Menu";
        const dishes = Array.isArray(data.dishes)
          ? (data.dishes as ApiDishSummary[])
          : [];
        for (const d of dishes) {
          if (d.eligible !== false) {
            rawCandidates.push({ restName, dish: d });
          }
        }
      }

      // Match card sequence to the exact order dishes appear in Genie's reply text
      const lowerReply = replyText.toLowerCase();
      const replyLines = lowerReply.split("\n");
      const getMentionOrder = (item: { restName: string; dish: ApiDishSummary }): number => {
        if (!lowerReply) return Number.MAX_SAFE_INTEGER;
        const fullName = item.dish.name.toLowerCase();
        const baseName = (item.dish.base_name || item.dish.name).toLowerCase();
        const restLower = item.restName.toLowerCase();
        const priceToken = `₹${item.dish.price}`;

        // 1. Best match: same line contains dish + restaurant (or dish + exact price)
        for (let i = 0; i < replyLines.length; i++) {
          const line = replyLines[i]!;
          const hasDish = line.includes(fullName) || line.includes(baseName);
          if (hasDish && (line.includes(restLower) || line.includes(priceToken))) {
            return i;
          }
        }
        // 2. Fallback: exact dish name position
        const fullIdx = lowerReply.indexOf(fullName);
        if (fullIdx >= 0) return 1000 + fullIdx;
        // 3. Fallback: base dish name position
        const baseIdx = lowerReply.indexOf(baseName);
        if (baseIdx >= 0) return 5000 + baseIdx;
        // 4. Fallback: restaurant name position
        const restIdx = lowerReply.indexOf(restLower);
        if (restIdx >= 0) return 10000 + restIdx;
        return Number.MAX_SAFE_INTEGER;
      };

      const mentioned = rawCandidates
        .map((item, origIdx) => ({ item, order: getMentionOrder(item), origIdx }))
        .filter((x) => x.order < Number.MAX_SAFE_INTEGER)
        .sort((a, b) => a.order - b.order || a.origIdx - b.origIdx)
        .map((x) => x.item);

      const unmentioned = rawCandidates.filter(
        (item) => getMentionOrder(item) === Number.MAX_SAFE_INTEGER,
      );

      // Show mentioned dishes FIRST in exact text sequence, then distinct extras up to 12
      const cards: { restName: string; dish: ApiDishSummary }[] = [];
      for (const item of mentioned) {
        if (cards.length >= 12) break;
        if (!cards.some((c) => c.dish.id === item.dish.id)) {
          cards.push(item);
        }
      }
      const seenBase = new Set<string>(
        cards.map((c) => (c.dish.base_name || c.dish.name).toLowerCase()),
      );
      for (const item of unmentioned) {
        if (cards.length >= 12) break;
        const keyName = (item.dish.base_name || item.dish.name).toLowerCase();
        if (!seenBase.has(keyName)) {
          seenBase.add(keyName);
          cards.push(item);
        }
      }
      for (const item of unmentioned) {
        if (cards.length >= 12) break;
        if (!cards.some((c) => c.dish.id === item.dish.id)) {
          cards.push(item);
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
          {cards.length > 0 && (() => {
            const cardImgs = assignUniqueDishImages(cards.map((c) => c.dish));
            return (
            <div className="space-y-1">
              {cards.length > 3 && (
                <p className="px-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  {cards.length} matching options · slide to explore →
                </p>
              )}
              <div className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-smooth pb-1.5 pr-2">
                {cards.map(({ restName, dish }) => (
                  <article
                    key={dish.id}
                    className="flex w-[166px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] transition-shadow hover:shadow-[var(--shadow-card)]"
                    style={{ boxShadow: "var(--shadow-card)" }}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[var(--surface-warm)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cardImgs.get(dish.id) ?? getDishImage(dish.base_name, dish.id)}
                        alt={dish.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                      <div className="space-y-0.5">
                        <div className="flex items-start gap-1">
                          <span className="mt-0.5 shrink-0 scale-90">
                            <VegMark type={dish.veg_type} />
                          </span>
                          <p className="line-clamp-2 text-xs font-bold leading-tight text-[var(--ink)]">
                            {dish.name}
                          </p>
                        </div>
                        <p className="flex items-center gap-1 truncate text-[11px] text-[var(--ink-muted)]">
                          <span className="truncate">{restName}</span>
                          <span aria-hidden="true">·</span>
                          <Timer className="h-3 w-3 shrink-0" />
                          <span className="shrink-0">{formatMinutes(dish.eta_minutes)}</span>
                        </p>
                      </div>
                      <div className="flex items-center justify-between border-t border-[var(--line)] pt-1.5">
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ink)]">
                          {formatRupees(dish.price)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await addDish(dish.id, 1, false);
                          }}
                          className="rounded-md bg-[var(--brand-tint)] px-2.5 py-1 text-[11px] font-bold text-[var(--brand-cta)] transition-colors hover:bg-[var(--brand-cta)] hover:text-white"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
            );
          })()}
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
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)]">
              <Timer className="h-3.5 w-3.5 shrink-0" />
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
      name === "create_group_order" &&
      typeof data.share_path === "string"
    ) {
      return (
        <GroupLinkCard
          key={key}
          restaurantName={String(data.restaurant_name ?? "Restaurant")}
          sharePath={data.share_path}
          shareUrl={typeof data.share_url === "string" ? data.share_url : ""}
          copiedCount={typeof data.copied_item_count === "number" ? data.copied_item_count : 0}
        />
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

  const itemCount = cart?.lines.reduce((sum, l) => sum + l.quantity, 0) ?? 0;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_300px]">
      {/* Left Main Chat Column */}
      <div className="flex min-h-[calc(100vh-11rem)] min-w-0 flex-col justify-between gap-4 lg:min-h-[calc(100vh-9.5rem)]">
        {/* Top Genie Header Card */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-3.5"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand-tint)] text-[var(--brand)]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base font-bold leading-tight text-[var(--ink)]">
                Genie
              </h1>
              <p className="text-xs text-[var(--ink-muted)]">
                English or Hinglish · Every order needs your confirmation
              </p>
            </div>
          </div>
          {voiceEnabled && (
            <button
              type="button"
              aria-pressed={speakReplies}
              onClick={() => {
                const next = !speakReplies;
                setSpeakReplies(next);
                window.localStorage.setItem("twiggy_speak_replies", next ? "1" : "0");
                if (!next) {
                  audioRef.current?.pause();
                  setPlayingMsgId(null);
                }
              }}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                speakReplies
                  ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                  : "border-[var(--line)] bg-[var(--surface-warm)] text-[var(--ink)] hover:border-[var(--brand)]",
              )}
            >
              {speakReplies ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              Speak replies
            </button>
          )}
        </div>

        {/* Messages */}
        <div
          className="flex-1 space-y-5 overflow-y-auto pb-4 pr-1"
          aria-live="polite"
        >
          {messages.length === 0 && (
            <div className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-10 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-tint)] text-[var(--brand)]">
                <Sparkles className="h-5 w-5" />
              </span>
              <p className="mx-auto max-w-md text-sm text-[var(--ink-muted)]">
                {weatherHeadline
                  ? weatherHeadline
                  : usualsLine
                    ? `Welcome back! Want your usual (${usualsLine})?`
                    : "Ask Genie for safe dishes, quick edits, order tracking, or a group link."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {STARTER_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSend(chip)}
                    className="inline-flex h-10 items-center rounded-full border border-[var(--line)] bg-[var(--surface-warm)] px-4 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-cta)]"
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
                  <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[var(--brand-tint)] px-4 py-2.5 text-sm font-medium text-[var(--ink)]">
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
              <div key={msg.id} className="max-w-[96%] space-y-3">
                {toolParts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-10">
                    {toolParts.map((tp, idx) => (
                      <ToolChip key={tp.toolCallId ?? `${msg.id}-t-${idx}`} part={tp} />
                    ))}
                  </div>
                )}

                {text && (
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-tint)] text-[var(--brand)]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div
                        className="rounded-2xl rounded-bl-sm border border-[var(--line)] bg-[var(--surface)] px-4 py-3"
                        style={{ boxShadow: "var(--shadow-card)" }}
                      >
                        <FormattedGenieText text={text} />
                      </div>
                      {voiceEnabled && (
                        <button
                          type="button"
                          onClick={() => void playSummary(msg.id, text, toolParts)}
                          aria-label={playingMsgId === msg.id ? "Stop speaking reply" : "Play reply summary"}
                          className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-warm)] hover:text-[var(--ink)]"
                        >
                          {playingMsgId === msg.id ? (
                            <>
                              <Square className="h-3 w-3 fill-current text-[var(--brand)]" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              Listen
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {toolParts.map((tp, idx) => {
                  const isLastStreaming =
                    isStreaming && msg.id === messages[messages.length - 1]?.id;
                  const card = renderRichToolCards(
                    tp,
                    `${msg.id}-card-${idx}`,
                    text,
                    isLastStreaming,
                  );
                  return card ? (
                    <div key={`${msg.id}-wrap-${idx}`} className="pl-10">
                      {card}
                    </div>
                  ) : null;
                })}
              </div>
            );
          })}

          {isStreaming && messages[messages.length - 1]?.role === "user" && (
            <div className="ml-10 inline-flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
              Thinking...
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="ml-10 flex items-center justify-between gap-3 rounded-2xl bg-[var(--error-tint)] px-4 py-3 text-sm text-[var(--error)]"
            >
              <span>
                {(() => {
                  const raw = error.message?.trim() ?? "";
                  try {
                    const parsed = JSON.parse(raw) as {
                      error?: { message?: string };
                    };
                    if (parsed?.error?.message) return parsed.error.message;
                  } catch {
                    // plain text error
                  }
                  if (/limit|quota|429/i.test(raw)) {
                    return "All AI model limits are exceeded right now. Please try again in a moment.";
                  }
                  return "Genie is busy right now. Please try again in a moment.";
                })()}
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Cleanly Pinned Composer Pill Bar (never overlaps messages) */}
        <div className="sticky bottom-14 z-10 bg-[var(--surface-page)]/95 pb-2 pt-2 backdrop-blur lg:bottom-0">
          {voiceError && (
            <p className="mb-1.5 text-xs text-[var(--error)]" role="status">
              {voiceError}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-1.5"
            style={{ boxShadow: "var(--shadow-float)" }}
          >
            {hasMicSupport && (
              <button
                type="button"
                onClick={() => void toggleRecording()}
                disabled={isTranscribing || isStreaming}
                aria-label={isRecording ? "Stop recording" : "Speak message"}
                aria-pressed={isRecording}
                className={cn(
                  "flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-colors disabled:opacity-50",
                  isRecording
                    ? "bg-[var(--error-tint)] text-[var(--error)] animate-pulse"
                    : "bg-[var(--surface-warm)] text-[var(--ink-muted)] hover:text-[var(--brand-cta)]",
                )}
              >
                {isTranscribing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
                {isRecording ? `${recordSeconds}s` : null}
              </button>
            )}
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isRecording
                  ? "Listening (max 30s)..."
                  : isTranscribing
                    ? "Transcribing..."
                    : "Ask Genie what to order..."
              }
              aria-label="Message Genie"
              className="h-10 flex-1 bg-transparent px-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            {isStreaming ? (
              <button
                type="button"
                onClick={() => stop()}
                aria-label="Stop generating"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ink)] text-white"
              >
                <Square className="h-4 w-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-cta)] text-white transition-colors hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </form>
        </div>
      </div>

      {/* Right Sticky Rail: Live Cart Panel */}
      <aside className="hidden lg:sticky lg:top-24 lg:block">
        <section
          aria-labelledby="genie-cart-heading"
          className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-2.5">
            <h2
              id="genie-cart-heading"
              className="text-sm font-bold text-[var(--ink)]"
            >
              Your cart
            </h2>
            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
          </div>

          {!cart || cart.lines.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-xl bg-[var(--surface-warm)] px-4 py-8 text-center">
              <ShoppingBag className="h-5 w-5 text-[var(--ink-muted)]" />
              <p className="text-sm font-bold text-[var(--ink)]">
                Your cart is empty
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Tap + Add on any dish Genie recommends to start ordering.
              </p>
              <Link
                href="/home"
                className="mt-1 inline-flex h-9 items-center rounded-lg bg-[var(--brand-cta)] px-4 text-xs font-bold text-white hover:bg-[var(--brand-hover)]"
              >
                Browse restaurants
              </Link>
            </div>
          ) : (
            <CartPanel
              cart={cart}
              busyDishId={busyDishId}
              showHeading={false}
              onUpdateQty={(dishId, qty) => {
                void setQuantity(dishId, qty);
              }}
            />
          )}
        </section>
      </aside>
    </div>
  );
}
