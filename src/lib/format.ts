import type { OrderStatus } from "@/domain/constants";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatRupees(amount: number): string {
  const rounded = Math.round(amount);
  const abs = INR_FORMATTER.format(Math.abs(rounded));
  return rounded < 0 ? `-₹${abs}` : `₹${abs}`;
}

export function formatMinutes(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  return `${whole} min`;
}

export function formatTime(input: Date | string): string {
  const d = typeof input === "string" ? new Date(input) : input;
  const formatted = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(d);
  return formatted.toLowerCase();
}

export function formatDate(
  input: Date | string,
  now: Date = new Date(),
): string {
  const d = typeof input === "string" ? new Date(input) : input;
  const sameYear = d.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "Asia/Kolkata",
  }).format(d);
}

export function getPriceBandText(band: number): string {
  const clamped = Math.min(4, Math.max(1, Math.round(band)));
  return "₹".repeat(clamped);
}

const COVER_VARS = [
  "var(--cover-1)",
  "var(--cover-2)",
  "var(--cover-3)",
  "var(--cover-4)",
  "var(--cover-5)",
  "var(--cover-6)",
  "var(--cover-7)",
  "var(--cover-8)",
] as const;

export function getCoverColorVar(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return COVER_VARS[hash % COVER_VARS.length]!;
}

export function formatOrderStatus(status: OrderStatus): string {
  switch (status) {
    case "PLACED":
      return "Order placed";
    case "ACCEPTED":
      return "Accepted";
    case "PREPARING":
      return "Preparing";
    case "OUT_FOR_DELIVERY":
      return "Out for delivery";
    case "DELIVERED":
      return "Delivered";
    case "CANCELLED":
      return "Cancelled";
  }
}

export function getTimeGreeting(date: Date = new Date()): string {
  const hourStr = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(date);
  const hour = Number.parseInt(hourStr, 10);
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 22) return "Good evening";
  return "Craving something late?";
}

export function getTimeSuggestionChip(date: Date = new Date()): {
  label: string;
  query: string;
} {
  const hourStr = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(date);
  const hour = Number.parseInt(hourStr, 10);
  if (hour >= 5 && hour < 11) return { label: "Idli Sambar for breakfast?", query: "Idli" };
  if (hour >= 11 && hour < 15) return { label: "Paneer Biryani for lunch?", query: "Biryani" };
  if (hour >= 15 && hour < 19) return { label: "Crispy Vada Pav snack?", query: "Vada Pav" };
  return { label: "Warm Dal Makhani tonight?", query: "Dal Makhani" };
}
