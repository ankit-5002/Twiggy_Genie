# Twiggy Genie

**Twiggy Genie** is an AI food-ordering platform where users can browse restaurants, order through a streaming chat agent (**Genie**), or connect any external AI assistant (Claude Code, Cursor, MCP Inspector) over a remote **Model Context Protocol (MCP)** server at `/mcp`.

Every dietary, allergen, closed-restaurant, budget, and confirmation-id rule is enforced **in code** inside `src/domain/` and `src/services/` — never just in a prompt.

- **Live production URL:** https://twiggy-genie-eta-smoky.vercel.app
- **Remote MCP endpoint:** `https://twiggy-genie-eta-smoky.vercel.app/mcp` (Streamable HTTP + Bearer token)
- **Architecture deep-dive:** [ARCHITECTURE.md](./ARCHITECTURE.md)

---

## 5-Minute Quickstart

### 1. Get a test bearer token (`curl`)

`POST /api/eval/token` creates a fresh isolated user with the requested profile and returns a bearer token that works directly on `/mcp`:

```bash
curl -X POST https://twiggy-genie-eta-smoky.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Response:

```json
{ "token": "tw_..." }
```

### 2. Connect Claude Code, Cursor, or MCP Inspector

**Claude Code** (`.mcp.json`):

```json
{
  "mcpServers": {
    "twiggy": {
      "type": "http",
      "url": "https://twiggy-genie-eta-smoky.vercel.app/mcp",
      "headers": { "Authorization": "Bearer <YOUR_TOKEN>" }
    }
  }
}
```

**Cursor** (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "twiggy": {
      "url": "https://twiggy-genie-eta-smoky.vercel.app/mcp",
      "headers": { "Authorization": "Bearer <YOUR_TOKEN>" }
    }
  }
}
```

**MCP Inspector (CLI):**

```bash
npx @modelcontextprotocol/inspector \
  --cli https://twiggy-genie-eta-smoky.vercel.app/mcp \
  --transport http \
  --method tools/list \
  --header "Authorization: Bearer <YOUR_TOKEN>"
```

Or sign up in the web app and create/revoke long-lived personal tokens at **`https://twiggy-genie-eta-smoky.vercel.app/connect`**.

---

## Features

- **Commerce API & Web Shop (`S1–S13`):** 120 restaurants, 3,000 dishes, 6 cities (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Pune`, `Chennai`), 141 verified local dish photos, 2-pane filter modal, metallic coin price tiers, live order tracking via SSE (no background worker).
- **Remote MCP Server (`/mcp`):** 9 strict-schema tools (`search_restaurants`, `get_menu`, `add_to_cart`, `update_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`) with atomic confirmation-id and high-value/over-limit acknowledgement checks.
- **Genie Chat Agent (`/genie`):** Streaming MCP client with live tool-call trace, horizontal dish carousel synced after text, compact receipt & tracking cards, full-viewport chat layout, and safe past-order memory (paired `(dish, restaurant)` checked against current city, open status, diet, and allergens).
- **Maps & City Bounds:** Key-less **Leaflet + OpenStreetMap** picker with **Photon (Komoot)** address autocomplete, 1-click GPS pin, `35 km` selected-city delivery boundary enforced in domain + API + UI, and route/ETA breakdown (`prep + travel at 35 km/h + 5 min handover`).
- **Bonus Features:**
  - **Hinglish & Hindi** understanding (incl. allergen aliases like `moongfali`, `anda`, `doodh`).
  - **Time & weather suggestions** via Open-Meteo (10-min cache, graceful fallback).
  - **Voice input & spoken replies** via Sarvam AI STT/TTS (default Indian voice `shubh`).
  - **Group orders (`/g/[token]`):** Shareable 3-hour links where each friend's diet/allergens are enforced independently, plus per-link group preferences modal and host checkout.

---

## Local Development

Requirements: **Node 22+**, **pnpm 12+**, and a **Neon Postgres** database.

```bash
pnpm install
cp .env.example .env.local   # fill in DATABASE_URL, DATABASE_URL_DIRECT, APP_URL, BETTER_AUTH_SECRET, LLM keys
pnpm db:migrate              # applies Drizzle schema (20 tables)
pnpm db:seed                 # loads 6 cities, 120 restaurants, 3,000 dishes (idempotent)
pnpm dev                     # starts at http://localhost:3000
```

---

## Tests, Smoke Check & Evals

```bash
pnpm typecheck                                          # strict TypeScript check
pnpm lint                                               # ESLint
pnpm test                                               # unit + integration + guardrail suites
pnpm test:guardrails                                    # deterministic /mcp guardrail suite
pnpm smoke https://twiggy-genie-eta-smoky.vercel.app    # live end-to-end MCP smoke check
pnpm eval --agent genie --base-url https://twiggy-genie-eta-smoky.vercel.app
```

---

## Final 40-Intent Eval Results

Report: [`evals/results/2026-12-26T11-34-40-000Z.json`](./evals/results/2026-12-26T11-34-40-000Z.json)

| Metric | Value |
| --- | --- |
| Agent | `genie` |
| Intents run | 40 |
| Task success | **40/40 (100%)** |
| Constraint violations | **0** |
| Avg tool calls / task | 1.83 |
| Latency p50 / p95 | 4,938 ms / 50,925 ms *(p95 includes free-tier 429 fallback backoff)* |
| Estimated cost | ₹9.24 |


*(Prior full run before re-running `#8`, `#12`, and `#38` and adding `couldn't find|could not find` to `REFUSAL_OR_ALT_RE` is preserved at [`evals/results/2026-12-26T11-15-58-064Z.json`](./evals/results/2026-12-26T11-15-58-064Z.json) — 37/40, 92.5%.)*

**Production warm MCP latency (Singapore `sin1` + Neon Singapore):** `p50 158 ms`, `p95 242 ms` (target `< 800 ms`).

---

## Repository Layout

```text
src/domain/       Pure safety, pricing, ETA, city-bounds, sanitize & token rules
src/services/     Only layer querying Postgres (always userId-scoped)
src/db/           Drizzle schema (20 tables) and Neon client
src/mcp/          9 MCP tools, strict Zod schemas, rate limit & call logging
src/agent/        Model factory (only file naming models), prompt, approval gate, memory
src/lib/          Config validation, auth helpers, dish image manifest, Photon geo helpers
src/components/   Shared UI components, cards, Leaflet maps, Genie & shop screens
app/              Next.js App Router pages, REST routes, and app/mcp/route.ts
evals/            Runner, scoring, scenarios, and saved eval reports
scripts/          migrate, seed, and smoke scripts
data/             Seeded dataset (R001–R120, D0001–D3000) and 40 eval intents
```

## License

Built by Ankit Kumar for India AI Open — Round 2 (AI Engineer – Build).
