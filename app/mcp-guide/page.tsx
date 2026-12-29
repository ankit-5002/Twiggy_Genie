import { getConfig } from "@/lib/config";
import { McpGuideClient } from "@/components/McpGuideClient";

export const metadata = {
  title: "MCP Connect Guide — Twiggy Genie",
  description:
    "Easy step-by-step guide to connect Claude Code, Cursor, or MCP Inspector to Twiggy Genie's remote MCP server.",
};

export const dynamic = "force-dynamic";

export default function McpGuidePage() {
  const appUrl = getConfig().APP_URL.replace(/\/+$/, "");

  return <McpGuideClient appUrl={appUrl} mcpUrl={`${appUrl}/mcp`} />;
}
