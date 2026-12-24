# NOTES.md: Twiggy Genie

Confirmed library versions, architectural decisions, doc discrepancies settled, and ideas deferred to "Later".

## Confirmed versions (Phase 1, 2026-12-24)

All versions in `package.json` are pinned without `^` or `~`.

| Package | Pinned version | Notes |
| --- | --- | --- |
| Node.js (local / CI / prod) | Local `v24.15.0`, CI & Vercel `22.x` | `engines.node >= 22` |
| `pnpm` | `12.30.1` | Uses `pnpm-workspace.yaml` `allowBuilds` for `esbuild` and `sharp` |
| `next` | `16.5.3` | App Router, React 19 |
| `react` / `react-dom` | `19.3.1` | |
| `zod` | `4.6.7` | Zod 4 |
| `drizzle-orm` / `drizzle-kit` | `0.45.4` / `0.31.11` | |
| `@neondatabase/serverless` | `1.2.2` | WebSocket pool for Neon (`*.neon.tech`) |
| `pg` / `@types/pg` | `8.23.1` | Standard TCP pool for local / CI Postgres service container |
| `ws` / `@types/ws` | `8.23.4` / `8.18.2` | Passed to `neonConfig.webSocketConstructor` |
| `tailwindcss` / `@tailwindcss/postcss` | `4.3.5` | CSS-first `@import "tailwindcss"` |
| `typescript` | `5.9.3` | Pinned below 6.1 because `eslint-config-next@16.5.3` peer dep requires `<6.1.0` |
| `eslint` / `eslint-config-next` | `9.39.5` / `16.5.3` | Native flat config exports (`/core-web-vitals`, `/typescript`) |
| `vitest` | `5.1.2` | |
| `tsx` | `4.23.16` | Runs `scripts/migrate.ts` and `scripts/seed.ts` |
| `dotenv` | `18.0.10` | Loads `.env.local` in CLI scripts |
| `lucide-react` | `1.96.0` | Icons |
| `clsx` / `tailwind-merge` / `class-variance-authority` | `2.1.1` / `3.7.3` / `0.7.1` | shadcn/ui base utilities |
| `better-auth` | `1.7.32` | Verified core schema (`user`, `session`, `account`, `verification`) matches `src/db/schema.ts` exactly; uses `drizzleAdapter` from `better-auth/adapters/drizzle` and `toNextJsHandler` / `nextCookies` from `better-auth/next-js` |

### Still to confirm in later phases
- **MCP & AI SDK (Phase 5 & 8):** verify `mcp-handler` v2, `@modelcontextprotocol/server` v2, and AI SDK 7 exports at install time.
- **Vercel AI SDK 7 (`ai`, `@ai-sdk/google`, `@ai-sdk/mcp`, `@ai-sdk/react`)** (Phase 8): verify `createMCPClient` API and tool-approval options; verify exact Gemini Flash model ID and free-tier rate limits.
- **Sarvam API (`saaras` / `bulbul`)** (Phase 9): confirm `SARVAM_STT_MODEL` (`saaras:v3` vs `saaras:v4`) and pricing.

## Decisions and doc resolutions

- **Owner confirmed (2026-12-24):**
  - Database: Neon Postgres.
  - Public GitHub repository: `https://github.com/ankit-5002/Twiggy_Genie.git`.
  - Profile route convention: `GET` / `PATCH /api/me/profile` (per TRD) rather than `PUT /api/profile`.
  - Migration connection env var: `DATABASE_URL_DIRECT` (direct/unpooled Neon string, falling back to `DATABASE_URL` when local/CI).
  - Rate-limit IP hash salt env var: `IP_HASH_SALT` (optional).
- **Brief unlock date:** Owner confirmed proceeding with pushing to GitHub after phase approvals. Record exact unlock date here if needed for submission notes.
- **Base dish count discrepancy resolved:** `docs/02-trd.md` mentions 47 base dishes, while `docs/05-backend-schema.md` lists 46. Inspecting `data/dishes.json` confirms **46** unique base names (matching the seed check).
- **Dual DB pool driver:** `src/db/client.ts` uses `@neondatabase/serverless` WebSocket `Pool` for `*.neon.tech` URLs (interactive transaction support on Neon) and `pg.Pool` for plain TCP Postgres URLs (CI `postgres:16` service container).
- **`src/domain/sanitize.ts` added in Phase 1:** `docs/05-backend-schema.md` specifies that `scripts/seed.ts` runs the shared sanitiser to compute `restaurants.description_flagged` (exactly 8 flagged IDs). Phase 2 will add full unit tests covering all 120 descriptions and extra injection patterns.
- **DB-free `/api/health`:** `instrumentation.ts` runs `getConfig()` on server startup (`NEXT_RUNTIME === "nodejs"`), while `GET /api/health` itself makes no database call.

## Later

_Out-of-scope ideas go here instead of being built early._
