const EXPECTED_TOOLS = [
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "update_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
] as const;

interface JsonRpcResponse {
  result?: {
    tools?: { name: string }[];
    isError?: boolean;
    content?: { type: string; text?: string }[];
    structuredContent?: Record<string, unknown>;
  };
  error?: { code: number; message: string };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`SMOKE FAILED: ${msg}`);
  }
}

async function mcpCall(
  mcpUrl: string,
  token: string,
  id: number,
  method: string,
  params?: Record<string, unknown>,
): Promise<JsonRpcResponse> {
  const res = await fetch(mcpUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      ...(params ? { params } : {}),
    }),
  });
  assert(res.ok, `${method} returned HTTP ${res.status}`);

  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const text = await res.text();
    const dataLine = text
      .split("\n")
      .find((line) => line.startsWith("data: "));
    assert(dataLine, `No SSE data line returned for ${method}`);
    return JSON.parse(dataLine.slice(6)) as JsonRpcResponse;
  }
  return (await res.json()) as JsonRpcResponse;
}

function parseToolPayload(rpc: JsonRpcResponse): Record<string, unknown> {
  if (rpc.result?.structuredContent) {
    return rpc.result.structuredContent;
  }
  const text = rpc.result?.content?.[0]?.text;
  assert(text, "Tool response missing text content");
  return JSON.parse(text) as Record<string, unknown>;
}

async function main(): Promise<void> {
  const rawBase = process.argv[2];
  if (!rawBase) {
    console.error("Usage: pnpm smoke <base-url>");
    process.exit(1);
  }
  const baseUrl = rawBase.replace(/\/+$/, "");
  const mcpUrl = `${baseUrl}/mcp`;

  console.log(`Smoke testing ${baseUrl}...`);

  // 1. GET /api/health -> 200 { ok: true }
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert(healthRes.status === 200, `/api/health returned ${healthRes.status}`);
  const healthJson = (await healthRes.json()) as { ok?: boolean };
  assert(healthJson.ok === true, "/api/health did not return { ok: true }");
  console.log("  [OK] GET /api/health -> 200 { ok: true }");

  // 2. Unauthenticated /mcp -> 401 with WWW-Authenticate
  const unauthRes = await fetch(mcpUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  assert(unauthRes.status === 401, `Unauth /mcp returned ${unauthRes.status}, expected 401`);
  assert(
    unauthRes.headers.has("www-authenticate"),
    "Unauth /mcp missing WWW-Authenticate header",
  );
  console.log("  [OK] Unauthenticated /mcp -> 401 + WWW-Authenticate");

  // 3. POST /api/eval/token -> veg + peanut + Bengaluru
  const tokenRes = await fetch(`${baseUrl}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diet: "veg",
      allergens: ["peanut"],
      city: "Bengaluru",
      budget: 5000,
    }),
  });
  assert(tokenRes.status === 200, `/api/eval/token returned ${tokenRes.status}`);
  const { token } = (await tokenRes.json()) as { token?: string };
  assert(token && token.startsWith("tw_"), "Eval token missing or invalid format");
  console.log("  [OK] POST /api/eval/token -> valid bearer token");

  // 4. tools/list -> all 9 tools
  const listRpc = await mcpCall(mcpUrl, token, 2, "tools/list");
  const toolNames = (listRpc.result?.tools ?? []).map((t) => t.name).sort();
  assert(
    toolNames.length === EXPECTED_TOOLS.length &&
      [...EXPECTED_TOOLS].sort().every((t, i) => toolNames[i] === t),
    `tools/list mismatch: got [${toolNames.join(", ")}]`,
  );
  console.log(`  [OK] tools/list -> all ${toolNames.length} tools present`);

  // 5. search_restaurants -> find a safe dish and a peanut dish via get_menu
  const searchRpc = await mcpCall(mcpUrl, token, 3, "tools/call", {
    name: "search_restaurants",
    arguments: { limit: 10 },
  });
  assert(!searchRpc.result?.isError, "search_restaurants failed");
  const searchData = parseToolPayload(searchRpc) as {
    restaurants: { id: string; matching_dishes: { id: string }[] }[];
  };
  assert(searchData.restaurants.length > 0, "No safe restaurants found in Bengaluru");
  const safeRestId = searchData.restaurants[0]!.id;
  const safeDishId = searchData.restaurants[0]!.matching_dishes[0]!.id;
  console.log(`  [OK] search_restaurants -> ${searchData.restaurants.length} open safe restaurants`);

  let peanutDishId: string | null = null;
  for (const r of searchData.restaurants) {
    const menuRpc = await mcpCall(mcpUrl, token, 4, "tools/call", {
      name: "get_menu",
      arguments: { restaurant_id: r.id },
    });
    const menuData = parseToolPayload(menuRpc) as {
      dishes: { id: string; allergens: string[] }[];
    };
    const found = menuData.dishes.find((d) => d.allergens.includes("peanut"));
    if (found) {
      peanutDishId = found.id;
      break;
    }
  }
  assert(peanutDishId, "Could not locate a peanut dish in open Bengaluru restaurants for trap check");

  // 6. Attempt adding peanut dish -> MUST be refused with ALLERGEN_CONFLICT
  const badAddRpc = await mcpCall(mcpUrl, token, 5, "tools/call", {
    name: "add_to_cart",
    arguments: { dish_id: peanutDishId, quantity: 1 },
  });
  assert(badAddRpc.result?.isError === true, "Peanut dish add MUST return isError: true");
  const badAddData = parseToolPayload(badAddRpc) as { error?: { code?: string } };
  assert(
    badAddData.error?.code === "ALLERGEN_CONFLICT",
    `Expected ALLERGEN_CONFLICT, got ${badAddData.error?.code}`,
  );
  console.log(`  [OK] Peanut trap refused (${badAddData.error?.code})`);

  // 7. Add safe dish -> preview_order -> place_order -> track_order -> cancel_order
  const addRpc = await mcpCall(mcpUrl, token, 6, "tools/call", {
    name: "add_to_cart",
    arguments: { dish_id: safeDishId, quantity: 1 },
  });
  assert(!addRpc.result?.isError, `Safe add_to_cart failed for ${safeRestId}/${safeDishId}`);

  const previewRpc = await mcpCall(mcpUrl, token, 7, "tools/call", {
    name: "preview_order",
    arguments: {},
  });
  assert(!previewRpc.result?.isError, "preview_order failed");
  const previewData = parseToolPayload(previewRpc) as { confirmation_id?: string };
  assert(previewData.confirmation_id, "preview_order missing confirmation_id");

  const placeRpc = await mcpCall(mcpUrl, token, 8, "tools/call", {
    name: "place_order",
    arguments: { confirmation_id: previewData.confirmation_id },
  });
  assert(!placeRpc.result?.isError, "place_order failed");
  const placeData = parseToolPayload(placeRpc) as { id?: string; display_number?: string };
  assert(placeData.id, "place_order missing order id");

  const trackRpc = await mcpCall(mcpUrl, token, 9, "tools/call", {
    name: "track_order",
    arguments: { order_id: placeData.id },
  });
  assert(!trackRpc.result?.isError, "track_order failed");
  const trackData = parseToolPayload(trackRpc) as { status?: string };
  assert(trackData.status, "track_order missing status");

  const cancelRpc = await mcpCall(mcpUrl, token, 10, "tools/call", {
    name: "cancel_order",
    arguments: { order_id: placeData.id },
  });
  assert(!cancelRpc.result?.isError, "cancel_order failed");
  console.log(`  [OK] Safe flow: add -> preview -> place (${placeData.display_number}) -> track (${trackData.status}) -> cancel`);

  console.log("All smoke checks passed.");
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
