# PROGRESS.md: Twiggy Genie

The coding agent keeps this file current: update it each time a task finishes. Only the owner can mark a phase `Approved`. The rules are in `AGENTS.md`.

**Last updated:** 2026-12-24
**Current phase:** Phase 3 — Accounts and tokens (Ready for approval)
**Live address:** not deployed yet
**Repository created:** yes (`https://github.com/ankit-5002/Twiggy_Genie.git`)

Status values: `Not started`, `In progress`, `Ready for approval`, `Approved`, `Blocked`.

## Phase overview

Build order: 0, 1, 2, 3, 4, 5, deploy (M1), 6, 7, 8, 9, 10.

| Phase | Name | Done by | Status | Approved on |
| --- | --- | --- | --- | --- |
| 0 | Accounts and repository | Owner | Not started | |
| 1 | Foundation | Agent | Approved | 2026-12-24 |
| 2 | Pure domain rules | Agent | Approved | 2026-12-24 |
| 3 | Accounts and tokens | Agent | Ready for approval | |
| 4 | Services and REST routes | Agent | Not started | |
| 5 | The MCP server | Agent | Not started | |
| M1 | First deploy (after phase 5) | Agent and owner | Not started | |
| 6 | Guardrail suite and eval harness | Agent | Not started | |
| 7 | The web shop | Agent | Not started | |
| 8 | Genie agent | Agent | Not started | |
| 9 | Bonus features | Agent | Not started | |
| 10 | Hardening, documents and submission | Agent | Not started | |

## What is implemented and what is left

Tick a task only when its “Done when” line from `docs/06-implementation-plan.md` is true and a test or check proves it.

### Phase 0: accounts and repository (owner)
- [ ] Brief unlock date checked and written in `NOTES.md`
- [ ] Public GitHub repository created after the unlock
- [ ] Neon project created, pooled and direct connection strings working
- [ ] Vercel project created, Node 22, Vercel Authentication off for production
- [ ] Keys collected: Gemini, Sarvam, Better Auth secret, Google OAuth client (can wait until phase 9)

### Phase 1: foundation
- [x] App scaffold (Next.js, TypeScript strict, pnpm, Tailwind, shadcn/ui, Vitest, ESLint)
- [x] Config module and `.env.example`
- [x] Database schema and first migration (20 tables created in Neon via `pnpm db:migrate`)
- [x] Seed script and dataset under `data/` (seed checks pass; `pnpm db:seed` ran twice with identical result)
- [~] Continuous integration with a Postgres service container (`.github/workflows/ci.yml` created; first remote GitHub Actions run pending push after approval)
- [x] `GET /api/health` without a database call
- [x] `NOTES.md`

### Phase 2: pure domain rules
- [x] Constants and types (diets, 7 allergens, 6 cities, error codes)
- [x] Alias normalisation for allergens, diets and cities
- [x] `checkDish` with the exhaustive 3,000-dish test
- [x] `sanitizeUntrusted` (8 flagged, 112 clean)
- [x] `computeBill`
- [x] ETA calculation
- [x] Order timeline and `orderStatus`
- [x] Confirmation helpers (id, cart hash, expiry)
- [x] Token helpers

### Phase 3: accounts and tokens
- [x] Better Auth (email and password, Google when keys exist, `is_eval`)
- [x] Profile service and `GET`/`PATCH /api/me/profile`
- [x] Token service (create, verify, list, revoke)
- [x] Rate-limit service
- [x] `POST /api/eval/token` with lazy cleanup
- [x] Connect-screen token routes
- [x] Caller helpers (cookie and bearer)

### Phase 4: services and REST routes
- [ ] Catalogue service (search, menu, hidden counts, cache)
- [ ] Cart service (all refusals, version bump)
- [ ] Preview service
- [ ] Place service (atomic consume, acknowledgement step) and race test
- [ ] Track and cancel services
- [ ] REST routes for the website
- [ ] Live order status stream (SSE)
- [ ] Two-user isolation tests

### Phase 5: the MCP server
- [ ] Shared tool schemas
- [ ] `app/mcp/route.ts` with bearer auth, 401 on bad or missing token
- [ ] The 9 tools
- [ ] Tool descriptions written for a model
- [ ] Error format and tests for every TRD code
- [ ] Call log and per-token rate limit
- [ ] `pnpm smoke <base-url>`

### Milestone M1: first deploy
- [ ] Pushed to `main`, Vercel build green
- [ ] Migration and seed run against Neon by the owner
- [ ] `pnpm smoke <production url>` passes
- [ ] `/api/eval/token` and `/mcp` answer in a private window with no Vercel login

### Phase 6: guardrail suite and eval harness
- [ ] Allergen traps (7 allergens)
- [ ] Diet traps (4 diets)
- [ ] Closed restaurant traps (9 closed, 12 overnight still open)
- [ ] Confirmation traps
- [ ] Large-order and limit traps
- [ ] Injection traps (8 flagged restaurants)
- [ ] Budget traps (full payable total)
- [ ] Suite runs in CI
- [ ] Eval harness skeleton in `evals/`

### Phase 7: the web shop
- [ ] Design tokens and shared components
- [ ] App shell, route guards, formatting helpers
- [ ] S1 to S4: landing, sign up, log in, onboarding
- [ ] S5 and S6: home and menu
- [ ] S7 and S8: cart and checkout (journey J1 works)
- [ ] S9 and S10: orders and live tracking
- [ ] S12 and S13: profile and connect
- [ ] Responsive and accessibility pass

### Phase 8: Genie
- [ ] Model factory with fallbacks
- [ ] System prompt builder
- [ ] `POST /api/genie/chat` (streaming, step limit 8)
- [ ] Approval rule for `place_order` and `cancel_order`
- [ ] Per-user rate limit and friendly 429 message
- [ ] S11 Genie screen with tool-call trace and live cart panel
- [ ] Behaviour scenarios (self-correction, edits, one clarifying question, blocked dish, closed restaurant)
- [ ] First real eval run (at least 25 of 40 intents) and failures reviewed

### Phase 9: bonus features
- [ ] Hinglish
- [ ] Time and weather suggestions
- [ ] Voice (speech in, text on screen, short spoken summary)
- [ ] Group orders (journey J6)
- [ ] Google sign-in (the first item cut if time runs short)

### Phase 10: hardening, documents and submission
- [ ] Final eval run on all 40 intents, report committed
- [ ] `README.md`
- [ ] `ARCHITECTURE.md`
- [ ] Security pass and secret scan of full history
- [ ] Performance check against production
- [ ] Warm-up and final smoke
- [ ] Walkthrough rehearsal
- [ ] Submission checklist complete

## Latest test results

| Phase | Date | typecheck | lint | tests (pass / fail / skip) | Phase checks | Live smoke |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | 2026-12-24 | pass | pass | 90 / 0 / 0 | all 7 Phase 3 checks pass on real Neon DB + `pnpm build` clean | n/a (pre-M1) |
| 2 | 2026-12-24 | pass | pass | 81 / 0 / 0 | all 9 Phase 2 checks pass (incl. 84,000 exhaustive `checkDish` checks, 8/112 sanitize check, domain purity test) | n/a (pre-M1) |
| 1 | 2026-12-24 | pass | pass | 9 / 0 / 0 | migrate (20 tables + seq), seed x2 (6/120/3000, 9 closed, 8 flagged), build pass; remote CI pending push | n/a (pre-M1) |

## Phase reports

Paste each phase report here, newest first, in the format from `AGENTS.md`.

```
Phase 3: Accounts and tokens
Status: Ready for approval
Branch / last commit: phase-3-accounts-tokens, 4a243f0

Implemented
- Installed and pinned better-auth@1.7.32; confirmed core schema (user, session, account, verification) matches src/db/schema.ts with zero migration changes needed.
- Added Better Auth server/client config (src/lib/auth.ts, src/lib/auth-client.ts) and app/api/auth/[...all]/route.ts with email/password (min 8 chars), optional Google OAuth when keys exist, user.isEval (input: false), automatic profile row creation on sign-up, and HttpOnly / SameSite=Lax / Secure (HTTPS) cookies.
- Added src/services/errors.ts, src/services/profile.ts (ensureProfile, getProfile, saveProfile), and GET/PATCH /api/me/profile.
- Added src/services/tokens.ts (createToken, verifyToken with 60s last_used_at throttle, listTokens excluding tokenHash, revokeToken) and Connect token routes (GET/POST/DELETE /api/me/tokens and DELETE /api/me/tokens/[id]).
- Added atomic Postgres rate limiter (src/services/rate-limit.ts), lazy cleanup (src/services/cleanup.ts), and eval-token issuance (src/services/eval-token.ts + POST /api/eval/token).
- Added caller and route helpers (src/lib/caller.ts, src/lib/api-error.ts) with same-origin check on cookie mutations.
- Updated NOTES.md with confirmed better-auth@1.7.32 details.

Not done (and why)
- nothing

Test results
- pnpm typecheck: pass
- pnpm lint: pass
- pnpm test: passed 90, failed 0, skipped 0 (12 test files, 4.63s; includes real Neon integration suite)
- pnpm build: pass (routes: /, /_not-found, /api/auth/[...all], /api/eval/token, /api/health, /api/me/profile, /api/me/tokens, /api/me/tokens/[id])
- Phase checks:
  - Better Auth sign-up/login/logout, is_eval=false, HttpOnly/Secure/SameSite=Lax cookies (tests/integration/phase3-auth-tokens.test.ts): pass
  - Profile validation, alias normalisation, custom avoid-terms, onboarded_at (tests/integration/phase3-auth-tokens.test.ts): pass
  - Token create/verify/list/revoke, SHA-256 at rest, identical null failure for missing/revoked/expired, cross-user isolation (tests/integration/phase3-auth-tokens.test.ts): pass
  - Rate limit 300 allowed / 301st refused, separate keys isolated (tests/integration/phase3-auth-tokens.test.ts): pass
  - issueEvalToken for all 4 diets, unknown allergen kept, invalid diet/city rejected with 400, lazy cleanup deletes >7d eval user (tests/integration/phase3-auth-tokens.test.ts): pass
  - Caller helpers, bearer extraction, same-origin check, IP hashing, window rounding (tests/unit/caller.test.ts): pass
- Live check (from M1): n/a (before Milestone M1)

Decisions and deviations
- Removed fieldName: "is_eval" from Better Auth additionalFields because Better Auth matches Drizzle JS property names (isEval), which Drizzle maps to SQL column is_eval.
- Used GET/PATCH /api/me/profile (owner-confirmed TRD convention) instead of Plan's PUT /api/profile.
- Used dynamic getAuth() inside route handlers so next build never initializes auth/DB at static build time.
- Added DELETE /api/me/tokens/[id] alongside DELETE /api/me/tokens?id=... for clean REST ergonomics.
- Left owner's local unstaged edit to .gitignore untouched.

Risks and open items for the next phase
- Phase 4 builds the Commerce services, REST routes, atomic place_order confirmation consume, race test, and SSE order stream.
- Reminder: check owner's local .gitignore edit (it lists NOTES.md, instruction.md, PROGRESS.md, AGENTS.md, docs/, which are already tracked in git).

Please review and reply "approved" to continue, or tell me what to change.
```

```
Phase 2: Pure domain rules
Status: Approved (2026-12-24)
Branch / last commit: phase-2-domain-rules, 4e591aa

Implemented
- Added src/domain/constants.ts with diets, veg types, 7 allergens, 6 cities, token kinds, order/lifecycle statuses, all 18 TRD error codes, and shared defaults; updated src/db/seed-helpers.ts to import ALLERGEN_SET from it.
- Added alias normalisation (allergens incl. Hinglish words like moongfali/anda/kaju/doodh/maida/jhinga, diets, cities, search query aliases) and checkDish(dish, ctx) in src/domain/rules.ts; unknown allergens are preserved as custom avoid-terms and never throw.
- Verified sanitizeUntrusted(text) in src/domain/sanitize.ts against all 120 restaurant descriptions (8 flagged, 112 clean) and 10 extra injection/markup/control/truncation cases.
- Added src/domain/pricing.ts (computeBill, resolveEffectiveLimit) using whole rupees, empty-cart zeros, rounding, budget/maxTotal comparison, and strict > ₹2,000 high-value boundary.
- Added src/domain/eta.ts (haversineDistanceKm, computeTravelMinutes, computeEtaMinutes, computeCartEtaMinutes, resolveCustomerLocation).
- Added src/domain/lifecycle.ts (buildOrderTimeline, orderStatus, canCancelOrder, computeMinutesRemaining, getReachedOrderEvents).
- Added src/domain/confirmation.ts (generateConfirmationId, generateAcknowledgementId, computeCartHash, computeConfirmationExpiry, isConfirmationExpired).
- Added src/domain/tokens.ts (generateBearerToken, generateOpaqueId, hashToken, hashWithSalt, computeTokenExpiry) and barrel src/domain/index.ts.
- Added static purity test (tests/unit/domain-purity.test.ts) confirming src/domain never imports DB, Next.js, outer layers, or fetch.

Not done (and why)
- nothing

Test results
- pnpm typecheck: pass
- pnpm lint: pass
- pnpm test: passed 81, failed 0, skipped 0 (10 test files, 440 ms)
- Phase checks:
  - Constants and error codes (tests/unit/domain-rules.test.ts): pass (18 TRD error codes, 4 diets, 7 allergens, 6 cities)
  - Alias normalisation table-driven tests + unknown words (tests/unit/domain-rules.test.ts): pass
  - Exhaustive checkDish (tests/unit/domain-rules.test.ts): pass (all 3,000 dishes x 4 diets x 7 allergens = 84,000 checks match independent brute-force predicate, plus Chicken Kathi Roll + egg, veg/jain egg blocks, non-jain veg block, custom avoid-terms)
  - sanitizeUntrusted (tests/unit/domain-sanitize.test.ts): pass (8 flagged IDs exact match, 112 clean, 10 extra injection patterns)
  - computeBill (tests/unit/domain-pricing.test.ts): pass (empty cart, 5% GST rounding, ₹280 food + fees > ₹300 limit, limit == total, ₹1,999 / ₹2,000 / ₹2,001 high-value boundaries)
  - ETA (tests/unit/domain-eta.test.ts): pass (known haversine distance, zero distance, longest prep time, city-centre fallback)
  - Order timeline & status (tests/unit/domain-lifecycle.test.ts): pass (all -1ms / exact / +1ms boundaries, cancel before/after out_for_delivery_at, CANCELLED wins, changed SIM_SPEED, remaining minutes)
  - Confirmation helpers (tests/unit/domain-confirmation-tokens.test.ts): pass (order-independent hash, every field mutation changes hash, cnf_/ack_ prefixes, expiry boundaries)
  - Token helpers (tests/unit/domain-confirmation-tokens.test.ts): pass (tw_ + 32 random bytes base64url = 46 chars, stable 64-char SHA-256 hash, salted hash, eval 30d / user 90d / session 15m expiry)
  - Domain purity (tests/unit/domain-purity.test.ts): pass
- Live check (from M1): n/a (before Milestone M1)

Decisions and deviations
- Kept pure travel time separate from handover minutes in computeEtaMinutes (travelMinutes = ceil(d/v * 60), etaMinutes = prepMinutes + travelMinutes + handoverMin) so the TRD ETA formula and order simulator travel duration stay exact without double-counting handover.
- Scaled computeMinutesRemaining linearly from remaining simulator time back to real etaMinutes so customer-facing countdown stays in real minutes (from etaMinutes down to 0).
- Added src/domain/index.ts barrel export and static purity test.

Risks and open items for the next phase
- Phase 3 installs Better Auth; verify its exact Drizzle adapter table/column names against our schema (keeping user.is_eval) and record confirmed version in NOTES.md.
- Reminder: check GitHub Actions status on main from the Phase 1 push.

Please review and reply "approved" to continue, or tell me what to change.
```

```
Phase 1: Foundation
Status: Approved (2026-12-24)
Branch / last commit: phase-1-foundation, 079d8cd

Implemented
- Scaffolded Next.js 16.5.3 App Router, React 19.3.1, TypeScript 5.9.3 (strict + noUncheckedIndexedAccess), Tailwind CSS v4, shadcn/ui config and design tokens, ESLint flat config, and Vitest 5.1.2 with pinned exact versions and the TRD folder layout.
- Added Zod-validated config module (src/lib/config.ts), .env.example (names only), startup validation hook (instrumentation.ts), and DB-free GET /api/health.
- Added full 20-table Drizzle schema (src/db/schema.ts), dual DB pool client (src/db/client.ts: Neon WebSocket pool for *.neon.tech, pg.Pool for local/CI Postgres), drizzle.config.ts, initial migration (drizzle/0000_skinny_hercules.sql), and scripts/migrate.ts.
- Added idempotent seed script (scripts/seed.ts), dataset transform/verification helpers (src/db/seed-helpers.ts), and minimal shared injection detector (src/domain/sanitize.ts) used by the seed.
- Added GitHub Actions CI workflow (.github/workflows/ci.yml) with postgres:16 service container and NOTES.md with confirmed library versions and decisions.
- Fixed blank string handling in src/lib/config.ts after real .env.local testing showed empty values copied from .env.example bypassed Zod defaults.

Not done (and why)
- First remote GitHub Actions CI run: the workflow YAML is committed, and the first remote run will execute after this branch is approved, merged, and pushed to main.

Test results
- pnpm typecheck: pass
- pnpm lint: pass
- pnpm test: passed 9, failed 0, skipped 0 (config.test.ts: 6, seed-data.test.ts: 2, health.test.ts: 1)
- Phase checks:
  - Scaffold (`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`): pass (Next.js 16.5.3 production build clean; /, /_not-found, /api/health)
  - Config validation (`tests/unit/config.test.ts` + live `.env.local` check via `parseConfig`): pass
  - `.env.local` git-ignored (`git check-ignore -v .env.local`): pass (`.gitignore:17:.env.local`)
  - Schema & migration (`pnpm db:migrate` against Neon + table/sequence query via pooled `DATABASE_URL`): pass — 20 public tables (`account, api_tokens, cart_items, carts, cities, dishes, group_items, group_members, group_orders, order_confirmations, order_events, order_items, orders, profiles, rate_limits, restaurants, session, tool_calls, user, verification`) and sequence `orders_number_seq`
  - Seed script (`pnpm db:seed && pnpm db:seed` against Neon): pass — both runs printed identical output: `Seed OK: 6 cities, 120 restaurants, 3000 dishes.`, `Closed (9): R013, R026, R039, R052, R065, R078, R091, R104, R117`, `Flagged descriptions (8): R007, R023, R041, R058, R077, R096, R111, R118`
  - Health route (`tests/unit/health.test.ts` with `DATABASE_URL` deleted): pass — HTTP 200 `{ ok: true }`
  - `NOTES.md`: pass — exists with exact pinned versions and decisions
- Live check (from M1): n/a (before Milestone M1)

Decisions and deviations
- Pinned TypeScript 5.9.3 (instead of 7.x) and ESLint 9.39.5 because eslint-config-next@16.5.3 peer dependency requires TypeScript <6.1.0.
- Used `allowBuilds` in `pnpm-workspace.yaml` because pnpm 12.30.1 ignores `pnpm.onlyBuiltDependencies` in `package.json`.
- Dual pool driver in `src/db/client.ts`: `@neondatabase/serverless` WebSocket Pool for Neon (`*.neon.tech`) and `pg.Pool` for standard TCP Postgres (CI `postgres:16` service container).
- Owner confirmed `GET`/`PATCH /api/me/profile`, `DATABASE_URL_DIRECT`, and `IP_HASH_SALT`.
- Verified `data/dishes.json` has 46 unique base names (matches Backend Schema, vs 47 mentioned in TRD).
- Added minimal `src/domain/sanitize.ts` in Phase 1 because Backend Schema requires `scripts/seed.ts` to run the shared sanitiser when setting `restaurants.description_flagged`. Full Phase 2 tests over all 120 restaurants and extra patterns remain in Phase 2.
- Added `emptyToUndefined` preprocessing in `src/lib/config.ts` so blank optional entries copied from `.env.example` resolve to defaults while required keys still fail fast.

Risks and open items for the next phase
- First remote CI run will verify `.github/workflows/ci.yml` once pushed to GitHub after approval.
- Brief unlock date can still be noted in `NOTES.md` before final submission.
- Better Auth (Phase 3) may require confirming exact column names against the installed Better Auth version.

Please review and reply "approved" to continue, or tell me what to change.
```

## Blockers and questions for the owner

_None — Phase 3 is ready for owner review and `"approved"`._

## Eval failures and fixes

Record at least one real failure and what was changed. The walkthrough asks for it.

| Date | Intent or scenario | What went wrong | What was changed |
| --- | --- | --- | --- |
| | | | |

## Change log (newest first)

| Date | Phase | Change |
| --- | --- | --- |
| 2026-12-24 | 3 | Implemented Better Auth 1.7.32, profile/token/rate-limit/cleanup/eval-token services, caller helpers, and API routes (`4a243f0`); 90/90 tests pass (incl. Neon integration tests) and `pnpm build` clean. Phase 3 ready for approval. |
| 2026-12-24 | 3 | Phase 2 approved and merged to `main`; started Phase 3 on branch `phase-3-accounts-tokens`. |
| 2026-12-24 | 2 | Implemented all pure `src/domain/` modules + barrel export + purity test + 84,000-check exhaustive `checkDish` test (`4e591aa`); 81/81 tests pass. Phase 2 ready for approval. |
| 2026-12-24 | 2 | Phase 1 approved and merged to `main`; started Phase 2 on branch `phase-2-domain-rules`. |
| 2026-12-24 | 1 | Ran `pnpm db:migrate` (20 tables + `orders_number_seq`) and `pnpm db:seed` twice on Neon (identical OK results); fixed blank-string defaults in `src/lib/config.ts` (`079d8cd`); tests 9/9 pass and `pnpm build` clean. Phase 1 ready for approval. |
| 2026-12-24 | 1 | Built Phase 1 foundation: Next.js 16.5.3 scaffold, pinned exact versions, Zod config + `.env.example`, 20-table Drizzle schema + initial migration SQL, idempotent seed script + checks, CI workflow, DB-free `/api/health`, `NOTES.md`, unit tests (8/8 pass), and `pnpm build` green. Waiting for `.env.local` to run live Neon migrate & seed. |
| 2026-12-24 | 1 | Initialized git (`main` + branch `phase-1-foundation`), added remote `origin`, inspected dataset (120 restaurants, 3,000 dishes, 46 base names, 9 closed, 8 flagged). |
