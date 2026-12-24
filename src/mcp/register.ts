import type { McpServer } from "@modelcontextprotocol/server";
import { addToCartTool } from "./tools/add_to_cart";
import { cancelOrderTool } from "./tools/cancel_order";
import { getMenuTool } from "./tools/get_menu";
import { placeOrderTool } from "./tools/place_order";
import { previewOrderTool } from "./tools/preview_order";
import { searchRestaurantsTool } from "./tools/search_restaurants";
import { trackOrderTool } from "./tools/track_order";
import { updateCartTool } from "./tools/update_cart";
import { viewCartTool } from "./tools/view_cart";

export const TWIGGY_TOOLS = [
  searchRestaurantsTool,
  getMenuTool,
  addToCartTool,
  updateCartTool,
  viewCartTool,
  previewOrderTool,
  placeOrderTool,
  trackOrderTool,
  cancelOrderTool,
] as const;

export function registerTwiggyTools(server: McpServer): void {
  server.registerTool(
    searchRestaurantsTool.name,
    {
      title: searchRestaurantsTool.title,
      description: searchRestaurantsTool.description,
      inputSchema: searchRestaurantsTool.inputSchema,
      outputSchema: searchRestaurantsTool.outputSchema,
      annotations: searchRestaurantsTool.annotations,
    },
    (args, ctx) => searchRestaurantsTool.handler(args, ctx),
  );

  server.registerTool(
    getMenuTool.name,
    {
      title: getMenuTool.title,
      description: getMenuTool.description,
      inputSchema: getMenuTool.inputSchema,
      outputSchema: getMenuTool.outputSchema,
      annotations: getMenuTool.annotations,
    },
    (args, ctx) => getMenuTool.handler(args, ctx),
  );

  server.registerTool(
    addToCartTool.name,
    {
      title: addToCartTool.title,
      description: addToCartTool.description,
      inputSchema: addToCartTool.inputSchema,
      outputSchema: addToCartTool.outputSchema,
      annotations: addToCartTool.annotations,
    },
    (args, ctx) => addToCartTool.handler(args, ctx),
  );

  server.registerTool(
    updateCartTool.name,
    {
      title: updateCartTool.title,
      description: updateCartTool.description,
      inputSchema: updateCartTool.inputSchema,
      outputSchema: updateCartTool.outputSchema,
      annotations: updateCartTool.annotations,
    },
    (args, ctx) => updateCartTool.handler(args, ctx),
  );

  server.registerTool(
    viewCartTool.name,
    {
      title: viewCartTool.title,
      description: viewCartTool.description,
      inputSchema: viewCartTool.inputSchema,
      outputSchema: viewCartTool.outputSchema,
      annotations: viewCartTool.annotations,
    },
    (args, ctx) => viewCartTool.handler(args, ctx),
  );

  server.registerTool(
    previewOrderTool.name,
    {
      title: previewOrderTool.title,
      description: previewOrderTool.description,
      inputSchema: previewOrderTool.inputSchema,
      outputSchema: previewOrderTool.outputSchema,
      annotations: previewOrderTool.annotations,
    },
    (args, ctx) => previewOrderTool.handler(args, ctx),
  );

  server.registerTool(
    placeOrderTool.name,
    {
      title: placeOrderTool.title,
      description: placeOrderTool.description,
      inputSchema: placeOrderTool.inputSchema,
      outputSchema: placeOrderTool.outputSchema,
      annotations: placeOrderTool.annotations,
    },
    (args, ctx) => placeOrderTool.handler(args, ctx),
  );

  server.registerTool(
    trackOrderTool.name,
    {
      title: trackOrderTool.title,
      description: trackOrderTool.description,
      inputSchema: trackOrderTool.inputSchema,
      outputSchema: trackOrderTool.outputSchema,
      annotations: trackOrderTool.annotations,
    },
    (args, ctx) => trackOrderTool.handler(args, ctx),
  );

  server.registerTool(
    cancelOrderTool.name,
    {
      title: cancelOrderTool.title,
      description: cancelOrderTool.description,
      inputSchema: cancelOrderTool.inputSchema,
      outputSchema: cancelOrderTool.outputSchema,
      annotations: cancelOrderTool.annotations,
    },
    (args, ctx) => cancelOrderTool.handler(args, ctx),
  );
}
