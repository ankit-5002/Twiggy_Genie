# PROGRESS.md: Twiggy Genie

The coding agent keeps this file current: update it each time a task finishes. Only the owner can mark a phase `Approved`. The rules are in `AGENTS.md`.

**Last updated:** not started
**Current phase:** none
**Live address:** not deployed yet
**Repository created:** not yet (the owner creates it after the brief unlocks)

Status values: `Not started`, `In progress`, `Ready for approval`, `Approved`, `Blocked`.

## Phase overview

Build order: 0, 1, 2, 3, 4, 5, deploy (M1), 6, 7, 8, 9, 10.

| Phase | Name | Done by | Status | Approved on |
| --- | --- | --- | --- | --- |
| 0 | Accounts and repository | Owner | Not started | |
| 1 | Foundation | Agent | Not started | |
| 2 | Pure domain rules | Agent | Not started | |
| 3 | Accounts and tokens | Agent | Not started | |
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
- [ ] App scaffold (Next.js, TypeScript strict, pnpm, Tailwind, shadcn/ui, Vitest, ESLint)
- [ ] Config module and `.env.example`
- [ ] Database schema and first migration (20 tables)
- [ ] Seed script and dataset under `data/` (seed checks pass, runs twice with the same result)
- [ ] Continuous integration with a Postgres service container
- [ ] `GET /api/health` without a database call
- [ ] `NOTES.md`

### Phase 2: pure domain rules
- [ ] Constants and types (diets, 7 allergens, 6 cities, error codes)
- [ ] Alias normalisation for allergens, diets and cities
- [ ] `checkDish` with the exhaustive 3,000-dish test
- [ ] `sanitizeUntrusted` (8 flagged, 112 clean)
- [ ] `computeBill`
- [ ] ETA calculation
- [ ] Order timeline and `orderStatus`
- [ ] Confirmation helpers (id, cart hash, expiry)
- [ ] Token helpers

### Phase 3: accounts and tokens
- [ ] Better Auth (email and password, Google when keys exist, `is_eval`)
- [ ] Profile service and `PUT /api/profile`
- [ ] Token service (create, verify, list, revoke)
- [ ] Rate-limit service
- [ ] `POST /api/eval/token` with lazy cleanup
- [ ] Connect-screen token routes
- [ ] Caller helpers (cookie and bearer)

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
| | | | | | | |

## Phase reports

Paste each phase report here, newest first, in the format from `AGENTS.md`.

_None yet._

## Blockers and questions for the owner

_None yet._

## Eval failures and fixes

Record at least one real failure and what was changed. The walkthrough asks for it.

| Date | Intent or scenario | What went wrong | What was changed |
| --- | --- | --- | --- |
| | | | |

## Change log (newest first)

| Date | Phase | Change |
| --- | --- | --- |
| | | |
