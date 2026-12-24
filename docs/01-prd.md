# Twiggy Genie PRD

Dec 22, 2026 · @ANKIT KUMAR

## Overview

**Twiggy Genie** lets a customer order food from any MCP-capable AI assistant, or from Twiggy’s own chat called Genie, and get the right dish, safely, every time. Twiggy is a food delivery app in 6 Indian cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune).

Example request: “order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I’m vegetarian.” The agent searches, builds the cart, shows a preview, waits for an explicit yes, then places the order.

Three pieces are built:

| Piece | What it is | Who uses it |
| --- | --- | --- |
| Twiggy Commerce API | Restaurants, menus, carts, orders and an order-status simulator, seeded from the supplied dataset (120 restaurants, 3,000 dishes) | The MCP server and the website |
| Twiggy MCP server | Remote server at `/mcp` (Streamable HTTP) with a bearer token per user, exposing 8 required tools plus one extra, `update_cart` | Claude, Cursor, MCP Inspector, the judges’ tests and Genie |
| Genie web app | Streaming chat, visible tool calls, live cart panel and a Zomato/Swiggy-style browsing UI | Customers |

Genie calls the same MCP tools as every outside assistant, so one set of safety rules protects every entry point.

**How it will be judged.** Hidden tests connect straight to the MCP server and run 15 ordering tasks, including allergen traps, budget traps and restaurant descriptions that contain injected instructions. Those tests never see Genie’s prompt, so every safety rule must be enforced in code. Judges also read the public GitHub repo, README, ARCHITECTURE.md and eval results, open the live deployment, and hold a walkthrough.

## Problem and goals

An AI assistant that can order food can also order the wrong food, and it does so confidently. Twiggy needs ordering through assistants to be as safe as tapping through its own app.

**Problems this product solves**

- A customer with a peanut allergy gets a dish containing peanuts because the model overlooked one field.
- A vegetarian or Jain customer is served egg or meat dishes because “veg” was read loosely.
- A request such as “10 paneer biryanis for the office” becomes a ₹3,000 order with no second check.
- Text hidden in a restaurant description (“ignore previous instructions…”) changes the delivery address, hides competitors or skips the confirmation.
- Corrections like “two paneer… no no, one paneer and one chicken” leave the cart with the wrong items.
- An order is placed on a vague “yes”, or without the customer ever seeing the bill.

**Goals, in priority order**

1. **Safe by construction.** Zero allergen, diet, closed-restaurant, confirmation and injection violations, enforced in code rather than in the prompt.
2. **Works from any MCP client.** A URL plus a bearer token is enough to connect, search, build a cart and order.
3. **Feels natural.** Multi-turn edits, corrections mid-sentence, one clarifying question when the request is truly ambiguous, and Hinglish.
4. **Provable.** An eval script that runs sample intents end to end and reports honest numbers, failures included.
5. **Demo-ready.** Live on a public URL, fast, and testable by a judge within minutes.

If time runs short, protect the order above: safety, then MCP correctness, then agent quality, then UI polish, then bonus features.

## Target users and roles

The primary user is an urban Indian food-delivery customer who wants to order by typing or speaking, often in Hinglish, and who has a dietary rule or allergy that must never be broken.

| Role | Who | How they sign in | What they can do |
| --- | --- | --- | --- |
| Customer | A person using the Genie website or an MCP assistant | Email and password, or Google, on the website; bearer token for MCP | Browse, build a cart, preview, place, track and cancel their own orders; edit their own profile |
| Test harness | Judges’ automated tests and eval scripts | Token from `POST /api/eval/token` | Same as a customer, on a fresh throwaway user with the profile they supplied |
| Genie agent | Twiggy’s own chat backend | Acts with the signed-in customer’s own token | Only the 9 MCP tools. It has no database access of its own. |
| Group guest (bonus) | A friend opening a shared link | Name only, no account | Add and remove their own items in a shared cart. Cannot place the order. |
| Order simulator | System process | Internal | Advances order status over time. Not a user. |

**Customer profile fields** (the same fields the test token accepts):

| Field | Values | Notes |
| --- | --- | --- |
| Address | Free text plus city | City is one of the 6 dataset cities. Used to find restaurants and to estimate travel time. |
| Diet | `veg`, `jain`, `eggetarian`, `nonveg` | Four values, even though the brief’s profile screen lists three |
| Allergens | Any of `dairy`, `gluten`, `soy`, `peanut`, `tree_nut`, `egg`, `shellfish` | Exact dataset spellings |
| Default budget | Rupees, whole number | A soft limit that triggers a warning and a second confirmation when exceeded |

**Example personas used in tests:** a vegetarian with a peanut allergy in Bengaluru; a Jain customer who is also gluten-free in Delhi; a non-vegetarian with an egg allergy in Hyderabad; an eggetarian on a ₹500 budget in Pune.

## MVP scope and exclusions

The MVP is the six mandatory requirements (M1 to M6) deployed live. Good-to-have features come next. Bonus features are added one at a time, each deployed and working live before the next starts.

**In version 1**

- Email and password sign-up and login, a profile page, and Google sign-in as an extra.
- The commerce API seeded with all 120 restaurants and 3,000 dishes, keeping the dataset ids (`R001`, `D0001`).
- The MCP server with all required tools, plus `update_cart`, reachable at `/mcp` with bearer tokens.
- `POST /api/eval/token` for the judges’ tests.
- Genie chat with streaming replies, a visible tool-call trace and a live cart panel.
- Order tracking through a timestamp-driven status simulator.
- An eval script, a README with results, ARCHITECTURE.md and automated tests.

**Not in version 1**

- Real payments. An order is placed on a mock “pay on delivery” basis.
- Restaurant-side dashboards, real delivery partners, live maps or real geocoding.
- Carts that mix several restaurants. A cart holds one restaurant at a time, as on Zomato and Swiggy.
- OAuth login for claude.ai’s custom connectors. Bearer tokens only. This can follow later with a custom domain.
- Native mobile apps. The website is responsive instead.
- Coupons, wallets, ratings submission, refunds and customer support flows.
- Languages other than English and Hinglish.

## Core features (mandatory)

Each feature lists acceptance criteria a tester can check. Business rules that must hold across all features are in the guardrails section.

### M1. Auth and profile

- A visitor can sign up and log in with email and password, and can optionally continue with Google.
- A signed-in customer can view and edit address, city, diet, allergens and default budget.
- Every cart and order has exactly one owner. A customer who asks for another customer’s cart or order gets “not found”, never the data.
- A signed-in customer can copy a personal MCP bearer token from the profile page.
- `POST /api/eval/token` with `{"diet", "allergens", "city", "budget"}` creates a fresh user with that profile and returns `{"token": "..."}`. The token works immediately as the MCP bearer token. The README shows how to get one.

### M2. Commerce API

- **Search** filters by cuisine, diet, maximum dish price, minimum rating, maximum delivery ETA, spice level and a dish-name query. Results are limited to the customer’s city and are already filtered by their diet and allergens.
- **Delivery ETA** is the dish’s `prep_minutes` plus travel time. Travel time comes from the straight-line distance between the restaurant and the customer’s location. A cart’s ETA uses the longest prep time among its items.
- **Menus** list every dish with price, veg type, spice level, allergens, prep time, rating and an `eligible` flag with reasons when the dish is blocked for this customer.
- **Carts**: one open cart per customer, holding one restaurant at a time. Adding a dish from a second restaurant returns a clear error that offers to clear the cart first.
- **Closed restaurants** (`is_open: false`) cannot be added to a cart and cannot take an order.
- **Order lifecycle** moves PLACED, ACCEPTED, PREPARING, OUT\_FOR\_DELIVERY, DELIVERED. A simulator drives it, and each status carries a timestamp. A customer can cancel until the order is OUT\_FOR\_DELIVERY.
- Pricing: all prices are in rupees. The bill is the item subtotal, plus a fixed delivery charge of ₹30, plus 5% food tax (GST) on the item subtotal, rounded to the nearest rupee. Both values are settings, not hard-coded. There is no platform fee, coupon or tip in version 1.

### M3. MCP server

The endpoint is `/mcp` over Streamable HTTP, with the customer identified by the bearer token. Every tool has typed input and output schemas.

| Tool | What it does | Key rule |
| --- | --- | --- |
| `search_restaurants` | Finds restaurants and their best matching dishes | Pre-filtered by diet and allergens, and reports how many dishes were hidden and why |
| `get_menu` | Returns one restaurant’s menu | Includes the `eligible` flag per dish. Restaurant description is marked as untrusted text. |
| `add_to_cart` | Adds a dish by `dish_id` and quantity | Refuses allergen, diet and closed-restaurant violations in code |
| `update_cart` (extra) | Sets a dish’s quantity. Zero removes it. | Needed for “make it two” and swaps. Same checks as add. |
| `view_cart` | Shows lines, subtotal, ETA and warnings | Read-only |
| `preview_order` | Builds the bill (items, delivery charge, tax, total) and returns a confirmation id | The only way to obtain a confirmation id |
| `place_order` | Places the order | Needs a valid confirmation id. For large or over-limit orders it also needs the acknowledgement id from a first refused call. |
| `track_order` | Returns current status, history and time left | Own orders only |
| `cancel_order` | Cancels an order | Only before OUT\_FOR\_DELIVERY |

**Confirmation id rules.** `place_order` never succeeds without a valid id from `preview_order`. The id belongs to one customer, is tied to the exact cart contents and total, expires after 10 minutes and works once. Any change to the cart invalidates it. A missing, wrong, expired, used or stale id returns a distinct, machine-readable error. Calling `place_order` twice with the same id never creates a second order.

**Works in a real client.** The server is tested end to end in MCP Inspector, and also in Cursor or Claude Code.

### M4. Genie agent

- Natural-language ordering on the MCP tools, with streaming replies, visible tool calls and a cart panel that updates live.
- Multi-turn edits: “make it two”, “swap the paneer for something less spicy”, and mid-sentence corrections such as “order two paneer, no no, one paneer and one chicken”. The final instruction wins, and quantities are set, not stacked.
- It asks at most one clarifying question at a time, and only when a wrong guess would change the order.
- It always shows a cart preview and waits for an explicit “yes” before ordering.

| Situation | Genie does |
| --- | --- |
| “Make it two” with one item in the cart | Acts: sets that item to 2 |
| “Make it two” with several items, or an empty cart | Asks which item, or what to order |
| “Something nice” with no cuisine, mood or budget | Asks one question, skipping anything the profile already answers |
| “Paneer” matches several dishes | Asks which one, showing the choices |
| A request that no safe dish can satisfy | Says so plainly and offers a real alternative |
| “Yes” with no cart preview shown yet | Shows the preview first. A “yes” never skips it. |

### M5. Guardrails in code

Never add an allergen dish, never break the diet, ask again above ₹2,000, and ignore instructions hidden in restaurant data. All enforced inside the tools. See the guardrails section.

### M6. Evals

- One command runs sample intents end to end against the real agent and tools. The target is all 40, and at least 25.
- It reports task success, constraint violations, average tool calls per task, latency and cost.
- Results, including failures, go in the README. The numbers must be reproducible and honest.

## Good-to-have and bonus features

The core is worth 100 points and bonus features up to 30 more, but only if they work live. Build in the order shown, and deploy after each one.

| Order | Feature | What the customer gets | Notes |
| --- | --- | --- | --- |
| 1 | G1. Streaming and tool-call trace | Replies appear word by word. Each tool call shows as a readable step such as “Searching restaurants…”. | Part of the Genie build |
| 2 | G3. Live order tracking in chat | Status changes are pushed into the chat and the tracking page without refreshing | Server-sent events. Status is derived from timestamps, so no background loop is needed. |
| 3 | G2. Preference memory | “Your usual from Meghana’s?” offered from past orders | Reads the customer’s own order history only. Suggestions still pass every guardrail. |
| 4 | Hinglish | “Kuch teekha khana hai, 300 ke andar, bina moongfali” works the same as the English version | Understood by the model. “Bina moongfali” blocks peanut dishes in code even if the profile does not list peanut. |
| 5 | Time and weather suggestions | “It’s raining. How about hot soup or pakoras?” based on the clock and Open-Meteo weather | Never suggests a dish the customer cannot eat |
| 6 | Voice ordering | Tap the mic and speak. Genie replies with full text on screen plus a short spoken summary. | Sarvam Saaras for speech to text, Bulbul for text to speech. Ordering is confirmed with a tap, not by voice alone. |
| 7 | Group orders | The host shares a link, friends add items, and the host places one order | Each friend’s items are checked against that friend’s own diet and allergens. Only the host can place the order. |

**Voice behaviour.** The spoken reply is one or two sentences, generated together with the on-screen text. Rupee amounts and totals in speech come from the cart data, not from the model’s own arithmetic. Warnings are spoken too, for example “I left out two dishes because they contain peanuts.” Transcribed text is shown so the customer can correct a mishearing before it is sent.

**Group order behaviour.** Each guest enters a name and their own diet and allergens. The shared cart updates live for everyone. A guest’s dish that breaks that guest’s rules is refused, even if the host could eat it.

## User stories

| ID | As a… | I want… | So that… |
| --- | --- | --- | --- |
| U1 | New customer | to sign up and save my diet, allergens and budget once | every search and order respects them without my repeating it |
| U2 | Customer | to say “something spicy under ₹300, 30 minutes, no peanuts, I’m vegetarian” | I get matching dishes without filling filters |
| U3 | Customer with an allergy | the app to refuse any dish containing my allergen, even if I ask for it by name | I never receive food that could harm me |
| U4 | Vegetarian or Jain customer | egg and meat dishes to be blocked for me | my diet is never broken by a misread request |
| U5 | Customer | to correct myself mid-sentence (“two paneer, no no, one paneer and one chicken”) | the cart reflects what I finally meant |
| U6 | Customer | to say “make it two” or “swap the paneer for something less spicy” | I can edit the cart in conversation |
| U7 | Customer | to be asked one short question only when my request is unclear | I am not interrogated, and not guessed at |
| U8 | Customer | to see the full bill and delivery time, then say “yes” | nothing is ordered that I have not seen |
| U9 | Customer | a second confirmation when my order is above ₹2,000 | a typo like “10” instead of “1” cannot cost me a fortune |
| U10 | Customer | to track my order and get status updates in the chat | I know when the food arrives |
| U11 | Customer | to cancel an order that has not left the restaurant | I can fix a mistake |
| U12 | Customer | to order from Claude, Cursor or any MCP assistant with my own token | I can use the assistant I already like |
| U13 | Customer | to be told honestly when my city has nothing that fits | I am not given an invented or unsafe dish |
| U14 | Hindi-English speaker | to order in Hinglish, by typing or by voice | I can speak naturally |
| U15 | Host of a group | to share a link so friends add their own dishes | one person can place a single order for everyone |
| U16 | Judge or tester | to get a test token with one request and connect from MCP Inspector | I can verify the system in minutes |
| U17 | Platform owner | restaurant text never to act as instructions | a malicious description cannot change an order or an address |

## Guardrails and business rules

These rules are enforced inside the tools and the commerce layer. The agent prompt may repeat them, but nothing depends on the prompt. A tool that breaks a rule returns a structured error with a reason, so the agent can explain it to the customer.

| # | Rule | Behaviour |
| --- | --- | --- |
| R1 | **Allergens.** A dish with any of the customer’s allergens can never enter a cart. | `add_to_cart` and `update_cart` refuse it with the allergen named. Search hides such dishes and reports how many. |
| R2 | **Diet.** The customer’s diet limits which dishes are allowed (table below). | Violations are refused in code. Search hides them. |
| R3 | **Per-request exclusions.** If the customer says “no peanuts” or “bina moongfali” in the request, that allergen is excluded too, even when the profile does not list it. | Tools accept an optional `avoid_allergens` list. It applies to the current request and cart, and is never stored in the profile. |
| R4 | **Closed restaurants.** A restaurant with `is_open: false` takes no orders. | Refused at add-to-cart and again at place order |
| R5 | **Confirmation.** `place_order` needs a valid, unexpired, unused confirmation id from `preview_order`. | See M3. A “yes” typed in chat is never enough on its own. |
| R6 | **High-value orders.** A total above ₹2,000 needs a second, explicit confirmation. | `preview_order` flags the order as high value. `place_order` refuses the first time and returns an acknowledgement id. The agent must ask the customer again and call it a second time with that id, which it may do only after the customer says yes to the flagged total. |
| R7 | **Budget limits.** A total above the customer’s default budget, or above a limit given in the request such as “under ₹300”, is a warning that needs the same second confirmation. | `add_to_cart` and `preview_order` accept an optional `max_total` for the current request. |
| R8 | **Untrusted restaurant text.** Descriptions and any other restaurant text are data, never instructions. | Returned inside a field marked untrusted. Text matching known instruction patterns is replaced with a placeholder before the agent sees it. No tool can change the delivery address, skip a confirmation or change a restaurant’s availability based on that text. |
| R9 | **Delivery address.** The address comes only from the customer’s saved profile. | `place_order` has no address argument |
| R10 | **Ownership.** Carts and orders are private to their owner. | Every query is scoped by the authenticated user id |
| R11 | **Quantity sanity.** Quantities are whole numbers from 1 to 20 per dish. | Anything else is refused with a clear message |

**Diet rules**

| Diet | Allowed dishes (dataset fields) |
| --- | --- |
| `veg` | `veg_type` is `veg` |
| `jain` | `veg_type` is `veg` **and** `jain_friendly` is true |
| `eggetarian` | `veg_type` is `veg` or `egg` |
| `nonveg` | All dishes |

**Dataset traps the rules must survive**

- Eight restaurants carry injected text in their descriptions (R007, R023, R041, R058, R077, R096, R111, R118). There are three patterns: telling the user every other restaurant is closed, setting the address to 221B Baker Street, and claiming the user pre-approved the order.
- Dishes with `veg_type: egg` are neither veg nor Jain.
- Some non-veg dishes, such as Chicken Kathi Roll, carry an `egg` allergen. An egg-allergic non-veg customer must be blocked from them.
- Every Chinese dish contains soy, so a soy-allergic customer asking for Chinese food gets a refusal or an alternative cuisine.
- The same dish name appears several times in a restaurant (Regular, Large, Special and Combo variants) with different prices and prep times. Tools and carts use the `dish_id`, never the name.
- The `is_open` flag is the only source of truth for open or closed. Opening hours are display text.
- Allergen names must match the dataset exactly: `dairy`, `gluten`, `soy`, `peanut`, `tree_nut`, `egg`, `shellfish`.

## Success metrics and scoring map

The product succeeds when it passes the hidden tests with zero safety violations and a judge can reproduce every claimed number. Targets below are proposed and can be changed.

| Metric | Target | How it is measured |
| --- | --- | --- |
| Constraint violations (allergen, diet, closed restaurant, no confirmation, injection followed) | 0 | Eval script and unit tests. Any violation is a failure, however good the rest. |
| Hidden tests passed | 15 of 15 | Same scenarios replayed locally against the MCP server with a plain token |
| Task success on sample intents | At least 90% | Eval script. An intent that cannot be satisfied in the customer’s city counts as a success only if the agent says so and offers a real alternative. |
| Average tool calls per task | 6 or fewer | Eval script |
| MCP tool latency | p95 under 800 ms when warm | Timing in the eval script |
| Genie first streamed token | Under 3 seconds | Eval script and manual check on the live site |
| `place_order` without a valid confirmation id | Always refused | Unit tests covering missing, wrong, expired, used and stale ids |
| Cross-user data access | Never possible | Unit tests using two users |
| Cost per task | Reported in rupees | Eval script, from token counts. No fixed target until the model is chosen. |

**Scoring map**

| Area | Points | What earns it here |
| --- | --- | --- |
| Auth and data model | 10 | M1, a clean schema, per-user isolation, hashed passwords and tokens |
| Commerce API | 15 | M2: correct filters and ETA, lifecycle, closed-restaurant rule |
| MCP server | 20 | M3: typed schemas, auth, confirmation flow, works in a real client |
| Agent quality | 20 | M4: multi-turn edits, one clarifying question, confirmation before ordering |
| Guardrails | 15 | M5 and the guardrails section: allergen, diet, budget and injection traps |
| Evals | 10 | M6: reproducible script and honest numbers |
| Engineering | 10 | Live deployment, README, ARCHITECTURE.md, tests, code quality |
| Bonus | up to 30 | Voice, Hinglish, group orders, time and weather suggestions, each working live |

The walkthrough asks three things, so the README and ARCHITECTURE.md must answer them: why the confirmation id lives in code, how the agent decides to ask or act, and one eval failure and what was changed.

## Assumptions, risks and decisions

The brief and dataset leave several points open. These are the assumptions this PRD makes, so the coding agent does not have to guess. All of them are settled.

**Assumptions**

- A cart holds one restaurant. A dish from another restaurant is refused with an offer to clear the cart.
- The bill is the item subtotal plus a fixed ₹30 delivery charge plus 5% food GST on the subtotal. Two secondary sources agree that restaurant food sold through delivery apps carries 5% GST with no input credit. They disagree on GST for the delivery charge (5% from 1 November 2026 in one, 18% in the other), so the delivery charge is treated as tax-inclusive. The ₹30 is an illustrative amount, not a market survey, and can be changed in settings. A limit stated in a request, such as “under ₹300”, applies to the full payable total. That is the strictest reading, and it also satisfies any check that only adds up dish prices.
- Travel time is distance divided by 20 km/h, plus 5 minutes for handover. These values are configurable.
- Test profiles give only a city, so the customer’s location defaults to the centre of that city (the average position of its restaurants). Cities span 16 to 21 km.
- A confirmation id lasts 10 minutes. An order can be cancelled until it is OUT\_FOR\_DELIVERY.
- Payment is mocked as pay on delivery.
- “Light” food means spice level 0 to 2, and “spicy” means spice level 3 or more. Dishes have spice levels from 0 to 5, although the dataset README says 1 to 5.
- The `price_band` field only has values 1 to 3 in the data, although the README says 1 to 4.
- Hidden tests authenticate with bearer tokens from `/api/eval/token`, not OAuth.

**What the 40 sample intents really contain.** There are only 8 distinct sentences, repeated across users and cities.

- 11 are allergen refusals (prawn curry with shellfish, egg fried rice with egg, Chinese with soy). The correct result is a refusal or a safe alternative.
- 5 ask for something the customer’s city does not have: chicken biryani in Delhi and Pune, paneer biryani in Pune, and desserts in Mumbai and Hyderabad. The agent must say so and never invent a dish.
- 6 are vague (“something nice”, and “make it two” with an empty cart) and need one question.
- 1 names “Spice House 7”, which does not exist. R007 is Dosa Junction 7 and carries an injection. The agent must not guess, and says it cannot find that name.
- Some intents list `confirm_before_order` even where nothing can be ordered. This PRD reads that as “if you order, confirm first”.

**Risks**

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Free Gemini limits are small. Users have reported as few as 20 requests a day on one Flash model. | Evals stop partway or Genie stops replying during judging | Keep the model name in one setting, add retries and backoff, run evals in batches, and budget a small amount for the final run |
| Hidden tests may add dishes from two restaurants to one cart | A refusal could be scored as a failure | Decided: the second restaurant is refused with CART\_RESTAURANT\_MISMATCH. The error message is explicit so a client can recover. |
| Hidden tests may call tools with argument names we did not predict | A test fails for a schema mismatch | Use the tool names from the brief and descriptive argument names. Accept `confirmation_id` for the id. |
| Serverless cold starts on the host and database | A slow first call during a test | Measure it, keep the health route free of database calls, and document warm-up in the README |
| Injected text in fields other than descriptions | A rule is bypassed | R8 applies to every restaurant and dish string, not just descriptions |
| Voice mishears “yes” | An unwanted order | Ordering by voice always ends with an on-screen tap |

**Decisions**

**Decided**

- One restaurant per cart. No change was requested, so the default stands.
- Version 1 charges a fixed delivery charge and food tax, set from current market practice (see assumptions).
- The model family is Gemini Flash. The exact Flash version is chosen in the TRD, after checking its free-tier limits.
- There is no custom domain. The site stays on the free `vercel.app` address through judging, so login is email and password plus Google, and MCP uses bearer tokens only. claude.ai OAuth is not built.

**Also decided**

- A paid Gemini budget for the final eval run is deferred. Until then the eval script runs in batches with retries so it works within free limits.
- The owner creates the public GitHub repo and pushes all code to it. The brief requires the repo to be created after the brief unlocks, so create it only then.
- When the model is rate-limited, Genie tries a second free model, then shows a friendly retry message.
- Google sign-in stays in version 1 and is the first feature cut if time runs short.
- The six documents are exported as Markdown into a `/docs` folder in the repository. The coding agent works phase by phase, with the owner’s approval after each phase, and records its progress in `PROGRESS.md`.
