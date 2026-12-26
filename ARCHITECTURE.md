# Architecture: Twiggy Genie

Twiggy Genie is a full-stack food-ordering platform built with Next.js App Router, Drizzle ORM on Neon Postgres, Better Auth, a remote Streamable HTTP MCP server at `/mcp`, and an AI chat agent (**Genie**) that acts as an ordinary MCP client of the same endpoint.

---

## 1. Layer Diagram

```mermaid
flowchart TB
  subgraph Clients["Clients"]
    Web["Web Shop (S1–S14)"]
    GenieUI["Genie Chat UI (/genie)"]
    Ext["External MCP Clients (Claude Code, Cursor, Inspector)"]
  end

  subgraph Edge["App Router & Auth Boundary"]
    Rest["REST Routes (/api/*)"]
    Chat["POST /api/genie/chat"]
    Mcp["Remote MCP Server (/mcp)"]
  end

  subgraph Core["Application Core"]
    Agent["src/agent (model.ts, prompt.ts, approval.ts, memory.ts)"]
    Tools["src/mcp (9 tools, strict Zod schemas, rate limit, call log)"]
    Services["src/services (ONLY layer querying DB, always userId-scoped)"]
    Domain["src/domain (pure rules: zero DB, zero Next.js, zero I/O)"]
  end

  Db[("Neon Postgres (20 tables)")]

  Web --> Rest
  GenieUI --> Chat
  Chat --> Agent
  Agent -- "HTTP + 15-min session Bearer token" --> Mcp
  Ext -- "HTTP + personal/eval Bearer token" --> Mcp
  Mcp --> Tools
  Rest --> Services
  Tools --> Services
  Services --> Domain
  Services --> Db
```

**Hard boundaries enforced by automated tests:**
- **Pure domain rules (`src/domain/`):** Allergen/diet eligibility (`checkDish`), prompt-injection sanitization (`sanitizeUntrusted`), bill math (`computeBill`), ETA & city-bounds (`haversineDistanceKm`, `isWithinCityBounds`), order timeline (`orderStatus`), and confirmation/token helpers. Verified by `tests/unit/domain-purity.test.ts` (zero DB/Next.js imports).
- **Single data path (`src/services/`):** Every REST route, MCP tool, and Server Component calls `src/services/` with an explicit `userId`. Verified by `tests/unit/commerce-schemas.test.ts` (no route handler imports `@/db/schema` or `drizzle-orm`).
- **Single model file (`src/agent/model.ts`):** Reads `LLM_PROVIDER`, `LLM_MODEL`, and `LLM_FALLBACKS`. No other file names an LLM model.

---

## 2. Token & Auth Model

All identities resolve to a single `userId` in Postgres. Better Auth manages browser sessions (`HttpOnly`, `SameSite=Lax`, `Secure` cookies); `/mcp` authenticates solely via `Authorization: Bearer <token>`.

| Token Kind | Issued By | Lifetime | Purpose |
| --- | --- | --- | --- |
| `user` | `/connect` (`POST /api/me/tokens`) | Long-lived (revocable) | Personal tokens for Claude Code, Cursor, MCP Inspector. Plaintext shown once; only SHA-256 hash stored. |
| `eval` | `POST /api/eval/token` | Short-lived (auto-cleaned > 7 days) | Fresh isolated user per eval/test call with `{ diet, allergens, city, budget }`. |
| `session` | `POST /api/genie/chat` | 15 minutes | Ephemeral token minted per chat turn so Genie calls `/mcp` as a normal client. Hidden from `/connect` and lazily cleaned on read. |

- Missing, malformed, expired, and revoked tokens all fail identically (`401 Unauthorized` + `WWW-Authenticate: Bearer`).
- `last_used_at` updates are throttled to at most once per minute per token.
- `/api/eval/token` and `/mcp` are rate-limited using Postgres counters (`rate_limits` table) so limits hold across serverless instances.

---

## 3. Confirmation Flow (Why `confirmation_id` Lives in Code)

A prompt instruction cannot prevent a hallucinating or prompt-injected model from calling `place_order` prematurely. Twiggy enforces confirmation **structurally in code**:

```mermaid
sequenceDiagram
  actor User
  participant Agent as Genie / MCP Client
  participant MCP as /mcp (place_order)
  participant DB as Postgres

  Agent->>MCP: preview_order()
  MCP->>DB: Re-check diet/allergens/open + compute bill & SHA-256 cart_hash
  MCP->>DB: Insert order_confirmations (10-min TTL, unused)
  MCP-->>Agent: { confirmation_id, bill, expires_at, ack flags }
  Agent-->>User: Show exact items, restaurant, address & payable total
  User-->>Agent: Explicit confirmation ("Yes, place order")
  Agent->>MCP: place_order(confirmation_id)
  MCP->>DB: Atomic UPDATE ... WHERE consumed_at IS NULL AND expires_at > NOW() AND cart_version matches
  alt total > ₹2,000 or > effective limit (1st attempt)
    MCP-->>Agent: HIGH_VALUE_ACK_REQUIRED / OVER_LIMIT_ACK_REQUIRED + acknowledgement_id
    User-->>Agent: Second explicit confirmation
    Agent->>MCP: place_order(confirmation_id, acknowledgement_id)
    MCP->>DB: Consume confirmation + ack, create order, mark cart ordered
  else within limits
    MCP->>DB: Create order (#T-XXXX), mark cart ordered
  end
```

**Error codes enforced atomically:**
- `CONFIRMATION_REQUIRED`, `CONFIRMATION_INVALID`, `CONFIRMATION_EXPIRED`, `CONFIRMATION_USED`, `CART_CHANGED`
- `HIGH_VALUE_ACK_REQUIRED` (payable total > ₹2,000) and `OVER_LIMIT_ACK_REQUIRED` (payable total > min(`profile.budget`, `max_total`))

> **Honest limitation:** Because stateless HTTP MCP has no interactive pause primitive, the server cannot cryptographically prove that a human clicked "yes" before an MCP client supplies `acknowledgement_id`. The two-step challenge forces a loud error, surfaces the exact bill and limit again, and requires a distinct single-use token generated only by the first refused call. On the web UI (`/checkout` and `/genie`), `src/agent/approval.ts` adds a client-turn gate so casual mentions of ordering never invoke `place_order`.

---

## 4. Ask-vs-Act Decision Order

Genie follows a strict first-match-wins order on every turn (`src/agent/prompt.ts`):

1. **Blocked:** If a requested dish or every candidate fails diet, allergen, closed-restaurant, or budget rules, **state explicitly what was blocked and why** *before* offering any safe alternative from a real search. Never silently substitute.
2. **Ambiguous target:** If an edit (`"make it two"`, `"remove that"`) matches multiple cart lines or none, or a dish name matches multiple variants, ask **one** short question listing the options.
3. **Missing essentials:** If there is no dish, cuisine, mood, or budget that the saved profile can fill, ask **one** short question (skipping anything the profile already answers).
4. **Over limit:** If the payable total exceeds ₹2,000 or the stated limit, display the bill, name the amount, and wait for a second confirmation.
5. **Otherwise act:** Call `add_to_cart` / `update_cart`, confirm what changed, and ask if the customer wants anything else before calling `preview_order`.

---

## 5. Guardrail Table

| Guardrail | Enforced In | Proof / Test |
| --- | --- | --- |
| **7 allergens** (incl. Hinglish aliases like `moongfali`, `anda`, `doodh`) & custom avoid-terms | `src/domain/rules.ts` (`checkDish`) + `catalogue`, `cart`, `orders`, `memory` | `tests/unit/domain-rules.test.ts` (exhaustive 3,000 × 4 × 7 matrix) + `tests/guardrails/guardrail-suite.test.ts` |
| **4 diets** (`veg`, `jain`, `eggetarian`, `nonveg`) | `src/domain/rules.ts` (`checkDish`) | Exhaustive unit matrix + `/mcp` guardrail suite |
| **Closed restaurants** (9 hardcoded closed in seed) | `src/services/catalogue.ts`, `cart.ts`, `orders.ts`, `memory.ts` | `RESTAURANT_CLOSED` refusal tests |
| **Prompt injection in restaurant text** (8 flagged descriptions) | `src/domain/sanitize.ts` (`sanitizeUntrusted`) | Withheld as `[description withheld: it contained instructions]` across search & menu |
| **Confirmation id + high-value/over-limit ack** | `src/services/orders.ts` (atomic SQL transactions) | `tests/integration/phase4-commerce.test.ts` + concurrent race test |
| **Strict unknown-field rejection** (no `user_id`, no `address`) | `src/lib/commerce-schemas.ts` (`.strict()`) | `tests/unit/commerce-schemas.test.ts` |
| **One restaurant per cart** | `src/services/cart.ts` | `CART_RESTAURANT_MISMATCH` unless `replace_cart: true` |
| **City delivery bounds (`35 km`)** | `src/domain/eta.ts` (`isWithinCityBounds`) + `src/services/profile.ts` | `tests/unit/domain-eta.test.ts` + `LocationPicker` boundary lock |
| **Two-user isolation** | Every `src/services/*` function requires and filters by `userId` | `tests/integration/phase3-auth-tokens.test.ts`, `phase4-commerce.test.ts` |
| **Safe past-order memory** | `src/agent/memory.ts` (`pickTopUsualPair`) | Pairs `(restaurantId, dishId)` and re-checks city, `isOpen`, and `checkDish()` with profile-keyed cache |

---

## 6. Pricing, ETA & Order Lifecycle

- **Money:** Whole rupees only. `subtotal + ₹30 delivery charge + Math.round(subtotal * 0.05) GST`. Stated limits apply to the full payable total.
- **ETA:** `prepMinutes + Math.ceil((distanceKm / 35) * 60) + 5` (default rider speed `35 km/h`, midpoint of 30–40 km/h, overridable via `TRAVEL_SPEED_KMH`; straight-line Haversine distance between restaurant and customer pin or city centre).
- **Maps:** Key-less **Leaflet + OpenStreetMap** tiles (`tile.openstreetmap.org`) with free **Photon (Komoot)** autocomplete & reverse geocoding. Delivery pins are constrained to `35 km` from the selected city centre.
- **Order status simulator:** Zero background workers. Status (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, or `CANCELLED`) is computed deterministically from stored timestamps (`placed_at`, `sim_speed`), streamed via SSE at `/api/orders/[id]/stream` with polling fallback.

---

## 7. Security Summary (Phase 10 Audit)

- **Zero `NEXT_PUBLIC_` secrets** across `src/`, `app/`, and `.env.example`.
- **Zero sensitive values logged** (`token`, `password`, `secret`, `confirmation_id`, `Authorization`, `apiKey`, `DATABASE_URL`).
- **Full git history scanned** (`AIza`, `gsk_`, `sk_sarvam`, `sk_test`, `npg_`) — zero leaked credentials.
- Every route handler delegates auth to `requireSessionCaller`, `requireBearerCaller`, or `isSameOrigin` (except intentionally public `/api/health`, `/api/auth/[...all]`, and opaque-token group views `/api/groups/[token]`).
- **Group orders:** Per-member diet and allergen rules are stored independently on `group_members` and enforced at item add, preview, and placement without mutating any user's saved profile.
