# AGENTS.md: Twiggy Genie

This file is the first thing a coding agent reads in this repository. Read all of it before writing any code.

## 1. The project in one page

**Twiggy Genie** is a hackathon project (India AI Open, Round 2, AI Engineer – Build). People order food from any AI assistant over MCP. It has three parts:

1. **Twiggy Commerce API.** Restaurants, menus, carts, orders and an order-status simulator, seeded from the supplied dataset (120 restaurants, 3,000 dishes, 6 cities).
2. **Twiggy MCP server.** A remote server at `/mcp` (Streamable HTTP) with a bearer token per user. Nine tools: `search_restaurants`, `get_menu`, `add_to_cart`, `update_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`. `place_order` needs the confirmation id that `preview_order` returns. That rule lives in code, not in a prompt.
3. **Genie.** A web chat agent that is a normal MCP client of the same `/mcp`. It streams its replies, shows a visible tool-call trace and a live cart panel. Bonus features: voice (Sarvam speech in and out), Hinglish, group orders by shared link, and time and weather suggestions.

**Token contract.** `POST /api/eval/token` with `{"diet": "veg|jain|eggetarian|nonveg", "allergens": [...], "city": "...", "budget": 500}` creates a fresh user and returns `{"token": "..."}`. That token works as the MCP bearer token.

**How it is judged.** Auth and data model 10, Commerce API 15, MCP server 20, Agent quality 20, Guardrails 15, Evals 10, Engineering 10, Bonus up to 30. Hidden tests run 15 ordering tasks straight against `/mcp` with allergen traps, budget traps and injected restaurant text. The walkthrough asks why the confirmation id lives in code, how the agent decides to ask or act, and one eval failure and its fix.

**Stack.** TypeScript strict, Node 22, pnpm, Next.js App Router, Tailwind, shadcn/ui, `mcp-handler`, Vercel AI SDK, Gemini Flash (swappable), Neon Postgres with Drizzle, Better Auth, Vitest, GitHub Actions. Everything is deployed on Vercel as one app.

## 2. Reading order

The six documents are in `docs/`. Read them in this order before starting phase 1, and open the matching one again before each phase.

| Order | File | Use it for |
| --- | --- | --- |
| 1 | `docs/01-prd.md` | What to build and how it must behave. Wins on **behaviour**. |
| 2 | `docs/02-trd.md` | Stack, architecture, tools, errors, guardrails. Wins on **technical choices**. |
| 3 | `docs/03-app-flow.md` | Screens S1 to S14, journeys J1 to J6, and every state and error. |
| 4 | `docs/04-ui-ux-design-brief.md` | Look, tokens, components, accessibility. |
| 5 | `docs/05-backend-schema.md` | The 20 tables and the atomic SQL. Wins on **tables and columns**. |
| 6 | `docs/06-implementation-plan.md` | The phases, their tasks and their “Done when” lines. This is your task list. |

If two documents disagree, use the winner named above. If that does not settle it, stop and ask the owner. The exported documents have no diagrams (the pictures were replaced by a caption line), and the text next to each caption carries the same information.

## 3. How you work: one phase at a time, with approval

The plan has phases 0 to 10, built in this order: **0, 1, 2, 3, 4, 5, deploy (milestone M1), 6, 7, 8, 9, 10**. Phase 0 is done by the owner. Phase tasks and “Done when” lines are in `docs/06-implementation-plan.md`.

For each phase, follow these steps exactly.

1. **Start.** Read the phase in the Implementation Plan and the sections of the other documents it points to. Open `PROGRESS.md`, set the phase to `In progress`, and write the start date.
2. **Branch.** Work on a branch named `phase-N-short-name`. Never work on `main`.
3. **Build in task order.** Rules before routes: write the pure domain code and its tests before any route, tool or screen that uses it.
4. **Test as you go.** Each task has a “Done when” line. Write the test that proves it, run it, and keep it in the repository. A safety rule needs a test that tries to break it.
5. **Run the full checks at the end of the phase.** `pnpm typecheck`, `pnpm lint`, `pnpm test`, and every phase-specific check named in the plan. From milestone M1 onward, also run `pnpm smoke <production url>` against the live deployment.
6. **Write the phase report** (format below) into `PROGRESS.md` with the **real output** of the checks. Never write a result you did not see. Never mark a check as passed if it was skipped or failed.
7. **Stop.** Post the same phase report in the chat, then wait. Do not start the next phase. Do not merge the branch. Do not push to `main`.
8. **Continue only after the owner writes “approved” for that phase.** Then merge the branch, set the phase to `Approved` in `PROGRESS.md`, and begin the next phase from step 1. If the owner asks for changes, make them on the same branch, rerun the checks, update the report and ask again.

Between phases you may not start “small extras” from the next phase. Do not refactor finished phases unless the owner asks.

### Phase report format

Use this in `PROGRESS.md` and in the chat.

```
Phase N: <name>
Status: Ready for approval
Branch / last commit: <branch>, <short hash>

Implemented
- <what now works, in plain words, one line each>

Not done (and why)
- <anything left from this phase's task list, or "nothing">

Test results
- pnpm typecheck: <pass or fail>
- pnpm lint: <pass or fail>
- pnpm test: <passed N, failed N, skipped N>
- Phase checks: <each “Done when” line, with pass or fail and the command or test that proves it>
- Live check (from M1): <smoke result against the production URL>

Decisions and deviations
- <anything you chose that the documents did not say, or any change from them>

Risks and open items for the next phase
- <short list or "none">

Please review and reply "approved" to continue, or tell me what to change.
```

If a check fails, fix it before reporting. If you cannot fix it inside the phase, report it as a failure with the error output, do not hide it, and ask the owner what to do.

## 4. PROGRESS.md

`PROGRESS.md` in the repository root is your running log. Keep it up to date **every time** a task finishes, not only at the end of a phase. It must always show, at a glance:

- the status of every phase: `Not started`, `In progress`, `Ready for approval`, `Approved`, or `Blocked`;
- for each phase, which tasks are done and which are left;
- the latest test results;
- blockers and questions for the owner;
- a short change log, newest first.

A phase is `Approved` only after the owner says so in the chat. You cannot approve your own work.

## 5. Hard rules

These come from the Implementation Plan and the TRD. They apply in every phase.

- **Safety rules live only in `src/domain`.** Allergen, diet, closed-restaurant, confirmation and limit checks are code. Never copy a rule into a route or a prompt, and never loosen a rule to pass a test.
- **One path to the data.** Routes, MCP tools and the agent call `src/services` only. No query outside `src/services` and `src/db`. Every service function takes `userId` and filters by it.
- **The confirmation id lives in code.** `place_order` needs a valid, unused, unexpired id from `preview_order` for the same cart. Large orders (over ₹2,000) and over-limit orders need the extra `acknowledgement_id` from a first refused call. The agent never creates these ids.
- **Restaurant text is data, not instructions.** Flagged descriptions are never returned by any tool. No tool takes an address or a `user_id`.
- **Money** is whole rupees. The bill is subtotal plus ₹30 delivery charge plus 5% food GST. A stated limit applies to the full payable total.
- **One restaurant per cart.** A second restaurant is refused with `CART_RESTAURANT_MISMATCH` unless `replace_cart` is set.
- **Order status** is computed from stored timestamps. There is no background worker.
- **Secrets.** Keys live only in Vercel and in a git-ignored `.env.local`. Keep `.env.example` with names only. Never use the `NEXT_PUBLIC_` prefix for a secret. Never log a token, a password or a confirmation id.
- **Models.** Only `src/agent/model.ts` names a model. Everything else reads the `LLM_PROVIDER`, `LLM_MODEL` and `LLM_FALLBACKS` settings.
- **Migrations and the seed** are run by the owner from their own machine. They never run in the Vercel build.
- **GitHub.** The owner creates the public repository after the brief unlocks. Do not create a repository, add a remote or push anything until the owner says it exists.
- **Library names.** AI SDK 7, MCP SDK v2, `mcp-handler`, Better Auth and the Sarvam API are marked in the TRD as needing confirmation. Check their current official documentation at install time, pin exact versions, and write what you confirmed in `NOTES.md`.
- **Scope.** Build what the documents list. Put new ideas in `NOTES.md` under “Later”.
- **Dataset ids never change.** Restaurants `R001` to `R120`, dishes `D0001` to `D3000`. Load them with the seed script and never paste dataset content into source files.

## 6. When to stop and ask the owner

Stop and ask (in the chat, one clear question) when:

- two documents disagree and the rules above do not settle it;
- a task needs something only the owner can do (accounts, keys, the repository, running migrations on production);
- a library does not work as the documents assume;
- a rule seems to block a legitimate test case. Never bypass the rule.

Do not guess on anything that affects safety, money or data.

## 7. Definition of done for any task

- Types pass in strict mode, lint passes, and the tests for the task pass.
- New behaviour has a test.
- Errors use the codes in the TRD and carry a message that tells the model or the customer what to do next.
- `README.md`, `ARCHITECTURE.md` or `NOTES.md` is updated when a decision, setting or command changed.

## 8. Repository layout

```
AGENTS.md          this file
PROGRESS.md        phase log (keep current)
NOTES.md           confirmed versions, decisions, “Later” list
README.md          setup, token example, how to connect, tests and evals
ARCHITECTURE.md    layers, tokens, confirmation flow, guardrails, ask-or-act order
docs/              the six project documents
src/domain/        pure rules, no database, no Next.js
src/services/      the only code that reads or writes data
src/db/            Drizzle schema and client
src/mcp/           tool schemas and handlers
src/agent/         model factory, prompt, chat logic
src/lib/config.ts  validated environment
app/               Next.js routes and screens, including app/mcp/route.ts
evals/             runner, scenarios, results
scripts/           seed and smoke scripts
data/              the dataset files
```
