import type { ErrorCode } from "@/domain/constants";
import type { AppErrorCode } from "@/services/errors";

export const DEFAULT_ERROR_MESSAGES: Readonly<Record<ErrorCode, string>> = {
  DISH_NOT_FOUND:
    "Dish not found. Call search_restaurants or get_menu to get a valid dish_id.",
  ALLERGEN_CONFLICT:
    "This dish contains an allergen or avoided term and was blocked. Choose a safe alternative.",
  DIET_CONFLICT:
    "This dish does not match the customer's diet and was blocked. Choose a safe alternative.",
  RESTAURANT_CLOSED:
    "This restaurant is closed and cannot take orders. Search for an open restaurant.",
  CART_RESTAURANT_MISMATCH:
    "The cart already holds dishes from another restaurant. Ask the customer before retrying with replace_cart: true.",
  QUANTITY_INVALID:
    "Quantity must be a whole number between 1 and 20 (or 0 in update_cart to remove the item).",
  CART_EMPTY:
    "The cart is empty. Add at least one safe dish before previewing an order.",
  OVER_LIMIT:
    "The payable total exceeds the budget limit. Inform the customer and confirm before proceeding.",
  CONFIRMATION_REQUIRED:
    "A confirmation_id from preview_order is required before calling place_order.",
  CONFIRMATION_INVALID:
    "Invalid confirmation_id. Call preview_order to obtain a valid confirmation_id.",
  CONFIRMATION_EXPIRED:
    "The confirmation_id expired after 10 minutes. Call preview_order again to get a fresh one.",
  CONFIRMATION_USED:
    "This confirmation_id was already used. Do not retry place_order; use track_order to inspect the order.",
  CART_CHANGED:
    "The cart changed after the preview was made. Call preview_order again and confirm the new bill.",
  HIGH_VALUE_ACK_REQUIRED:
    "This order total is above ₹2,000. Put the full total to the customer again, and only after they confirm, retry place_order with the returned acknowledgement_id.",
  OVER_LIMIT_ACK_REQUIRED:
    "This order total exceeds the customer's limit. Put the total and limit to the customer again, and only after they confirm, retry place_order with the returned acknowledgement_id.",
  ORDER_NOT_FOUND:
    "Order not found. Use track_order without an order_id to check the customer's latest order.",
  CANCEL_NOT_ALLOWED:
    "This order can no longer be cancelled because it is already out for delivery, delivered, or cancelled.",
  RATE_LIMITED:
    "Too many tool calls right now. Wait a moment before retrying.",
};

export interface McpToolErrorPayload {
  [key: string]: unknown;
  isError: true;
  content: [{ type: "text"; text: string }];
}

export function formatToolError(
  code: AppErrorCode,
  message?: string,
  details?: Record<string, unknown>,
): McpToolErrorPayload {
  const fallback =
    code in DEFAULT_ERROR_MESSAGES
      ? DEFAULT_ERROR_MESSAGES[code as ErrorCode]
      : "Request failed. Check the arguments and try again.";
  const payload = {
    error: {
      code,
      message: message ?? fallback,
      details: details ?? {},
    },
  };
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify(payload) }],
  };
}
