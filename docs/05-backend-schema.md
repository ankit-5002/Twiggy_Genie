# Twiggy Genie Backend Schema

Dec 23, 2026 · @ANKIT KUMAR

## Schema at a glance

The database has 20 tables. Four belong to Better Auth, three hold the dataset, and the rest hold carts, orders, group orders and two operational counters. Every table a customer owns points back to `user`. The catalogue is only ever read.

*Diagram: Everything a customer owns hangs off user; dishes are only ever read (entity diagram · 20 tables, 6 groups)*

Arrows point from a table to the table it references\
user · Better Auth · + is\_eval\
Catalogue · read only, from the seed · cities · restaurants · dishes · 120 restaurants, · 3,000 dishes\
city\
profiles · diet, allergens, city\
api\_tokens · SHA-256 hash, kind\
session, account · and verification\
carts · one open per user\
cart\_items · quantity 1 to 20\
order\_confirmations · secret id, single use\
the only route from\
cart to order\
orders · totals, scheduled times · no stored status\
order\_items · price copied at order\
order\_events · unique per status\
group\_orders · token hash, 3 hours\
group\_members · own diet, guest hash\
group\_items · one row per dish\
tool\_calls · no arguments stored\
rate\_limits · counter, no links

Orders are built only from an `order_confirmations` row, never straight from a cart. The sections below give every column.

## Conventions

The database is Postgres on Neon, accessed through Drizzle ORM. The schema lives in one file, `src/db/schema.ts`, and migrations are generated with `drizzle-kit` into `drizzle/`. This document says what the tables and columns are. How the rules use them is in the TRD.

| Topic | Rule |
| --- | --- |
| Names | Tables and columns are `snake_case`. Tables are plural nouns. Drizzle maps them to camelCase fields in code. |
| Ids of dataset rows | Kept exactly as supplied: `R001` to `R120` for restaurants and `D0001` to `D3000` for dishes. The hidden tests use them. |
| Ids of app rows | Text, with a short prefix and random part, for example `crt_`, `ord_`, `grp_`. Better Auth tables keep the text ids that library generates. |
| Secrets as ids | Confirmation ids (`cnf_`) and acknowledgement ids (`ack_`) are secrets, so they are random and unguessable. Tokens and share links are never stored in plain text. |
| Order number | A human number from a sequence that starts at 1001, shown as `#T-1042`. It is separate from the id. |
| Money | Whole rupees in `integer` columns. No decimals and no floating point. |
| Time | `timestamptz`, always UTC. Every table has `created_at` with a default of `now()`. Tables that change also have `updated_at`. |
| Booleans and nulls | Booleans are `not null` with a default. A column is nullable only when the absence means something, and that meaning is written next to it. |
| Arrays | Allergens are Postgres `text[]` columns with a default of an empty array. |
| Enums | Short fixed lists use Postgres enums: `diet`, `veg_type`, `token_kind`, `cart_status`, `group_status`. Order status is not stored (see the order tables). |
| Deleting | No soft delete. Deleting an account removes its cart, tokens and profile, and anonymises its orders. |
| Ownership | Every user-owned table has a `user_id`. Every service query on those tables filters by it. |

**Dataset values the schema must tolerate**

- `spice_level` runs from 0 to 5 in the data, although the dataset README says 1 to 5. The check allows 0 to 5.
- `price_band` is 1 to 3 in the data, although the README says 1 to 4. The check allows 1 to 4.
- Allergen names are exactly: dairy, gluten, soy, peanut, tree\_nut, egg, shellfish.
- Restaurant `open_hours` is a text range such as `10:00-23:00`. Twelve restaurants run `18:00-02:00`, past midnight. The `is_open` flag alone decides whether a restaurant takes orders. The hours text is only displayed.

## Account and token tables

**Better Auth tables.** Better Auth owns `user`, `session`, `account` and `verification`. Generate them with its CLI and its Drizzle adapter, then check the result against the installed version. Do not edit them by hand, with one exception: add the `is_eval` column to `user`.

| Table | Columns that matter to Twiggy |
| --- | --- |
| `user` | `id`, `name`, `email` (unique), `email_verified`, `image`, `created_at`, `updated_at`, plus **`is_eval boolean not null default false`** |
| `session` | `id`, `user_id` (cascade delete), `token` (unique), `expires_at`, `ip_address`, `user_agent` |
| `account` | `id`, `user_id` (cascade delete), `provider_id` (`credential` or `google`), `account_id`, `password` (scrypt hash, only for email sign-in), provider tokens for Google |
| `verification` | `id`, `identifier`, `value`, `expires_at` |

Eval users have an email of the form `eval-<uuid>@eval.invalid`, no `account` row and `is_eval = true`.

**`profiles`** holds what the guardrails read. One row per user, created at sign-up (empty) and completed in onboarding.

| Column | Type | Rule |
| --- | --- | --- |
| `user_id` | text, primary key | References `user(id)`, cascade delete |
| `address_text` | text, null | Free-text delivery address. Null means “use the city centre”. |
| `city` | text, null | References cities(name): Bengaluru, Mumbai, Delhi, Hyderabad, Chennai or Pune. Null until onboarding. |
| `lat`, `lng` | double precision, null | Customer location. Null means “use the city centre”. |
| `diet` | enum, null | `veg`, `jain`, `eggetarian`, `nonveg`. Null until onboarding. |
| `allergens` | text\[\], default empty | Subset of the 7 dataset names (check constraint) |
| `avoid_terms` | text\[\], default empty | Custom words to avoid that are not one of the 7 names. Matched case-insensitively against dish names and allergens. This column is an addition to the TRD, which says unknown allergens are kept as avoid-terms. |
| `budget_default` | integer, null | Rupees. Must be above 0 when set. |
| `onboarded_at` | timestamptz, null | Null sends the customer to onboarding |
| `created_at`, `updated_at` | timestamptz |  |

**`api_tokens`** holds the bearer tokens used by the MCP endpoint and, for session tokens, by Genie.

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `tok_` plus random. This is the only value that may appear in logs. |
| `user_id` | text | References `user(id)`, cascade delete |
| `token_hash` | text, unique | SHA-256 of the token, in hex. The token itself is never stored. |
| `kind` | enum | `eval` (30 days), `user` (90 days), `session` (15 minutes) |
| `label` | text, null | Name shown on the Connect screen |
| `created_at`, `expires_at` | timestamptz | `expires_at` is required |
| `last_used_at` | timestamptz, null | Updated on use, but at most once a minute per token, to avoid a write on every call |
| `revoked_at` | timestamptz, null | Set by **Revoke** on the Connect screen |

A token is valid when a row exists with that hash, `revoked_at` is null and `expires_at` is in the future.

## Catalogue tables

These three tables are filled once from the dataset files by the seed script and are read only at run time. There is no admin screen in version 1.

**`cities`**: one row per city, so the profile can point at it and the ETA rule has a default location.

| Column | Type | Rule |
| --- | --- | --- |
| `name` | text, primary key | Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune |
| `centre_lat`, `centre_lng` | double precision | The average position of that city’s restaurants, computed at seed time |

**`restaurants`** (120 rows)

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | Dataset id, `R001` to `R120` |
| `name` | text |  |
| `city` | text | References `cities(name)` |
| `cuisine` | text | One of South Indian, Chinese, Street Food, Healthy, North Indian, Seafood, Biryani, Desserts |
| `description` | text | Stored exactly as supplied. It is untrusted. Services never return it when `description_flagged` is true. |
| `description_flagged` | boolean, default false | Set by the seed script when the sanitiser matches an injection pattern. Eight rows are flagged: R007, R077, R023, R058, R118, R041, R096 and R111. |
| `lat`, `lng` | double precision | Restaurant position |
| `rating` | real | 0 to 5 |
| `open_hours` | text | Display only, for example `10:00-23:00` |
| `is_open` | boolean | The only open or closed signal. Nine rows are false: R013, R026, R039, R052, R065, R078, R091, R104, R117. |
| `price_band` | smallint | 1 to 4 (the data uses 1 to 3) |

**`dishes`** (3,000 rows)

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | Dataset id, `D0001` to `D3000` |
| `restaurant_id` | text | References `restaurants(id)`, indexed |
| `name` | text | As supplied, including any variant such as `Aloo Paratha (Large)` |
| `base_name` | text | Name without the variant suffix. Derived at seed time. |
| `variant` | text, null | Regular, Large, Special or Combo when the name ends in one of those. Null otherwise. |
| `category` | text | Menu group, derived at seed time from `base_name` (table below). The dataset has no category field. |
| `veg_type` | enum | `veg`, `egg`, `nonveg` |
| `jain_friendly` | boolean |  |
| `spice_level` | smallint | 0 to 5 |
| `allergens` | text\[\] | Subset of the 7 dataset names (check constraint) |
| `price` | integer | Rupees, above 0 |
| `prep_minutes` | integer | Above 0 |
| `rating` | real | 0 to 5 |

The same base dish appears in a restaurant under several variants with different prices and prep times, so every cart line, order line and tool call uses the dish `id`, never the name.

**Category map** used by the seed script. All 46 base names are covered. A name not in this map gets the category “Other”, and the seed script fails the build if any dish lands there.

| Category | Base names |
| --- | --- |
| Starters and snacks | Bhel Puri, Dabeli, Pani Puri, Vada Pav, Sprouts Chaat, Medu Vada, Fish Fry, Chilli Paneer, Veg Manchurian, Chicken Kathi Roll |
| Breakfast and tiffin | Idli Sambar, Masala Dosa, Mysore Masala Dosa, Rava Upma, Aloo Paratha, Chole Bhature, Pav Bhaji |
| Curries and mains | Butter Chicken, Chettinad Chicken, Crab Masala, Dal Makhani, Kadai Paneer, Kung Pao Chicken, Paneer Butter Masala, Prawn Curry, Rogan Josh, Veg Thali (Coastal) |
| Rice, noodles and biryani | Egg Biryani, Egg Fried Rice, Hyderabadi Chicken Biryani, Jeera Rice, Lemon Rice, Millet Khichdi, Mutton Biryani, Paneer Biryani, Schezwan Fried Rice, Veg Dum Biryani, Veg Hakka Noodles |
| Healthy bowls and salads | Grilled Chicken Bowl, Paneer Tikka Salad, Quinoa Salad |
| Desserts | Chocolate Brownie, Fruit Custard, Gulab Jamun, Peanut Chikki, Rasmalai |

The menu screens use `category` for their tabs.

## Cart tables

A user has at most one open cart. The cart holds dishes from one restaurant. Prices are not stored on cart lines. They are read from `dishes` each time, so a cart always shows the current catalogue price. The price is frozen only when a confirmation is made.

**`carts`**

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `crt_` plus random |
| `user_id` | text | References `user(id)`, cascade delete |
| `restaurant_id` | text, null | References `restaurants(id)`. Null while the cart is empty. Set by the first add and cleared when the last line is removed. |
| `status` | enum | `open` or `ordered`. A cart becomes `ordered` when its order is placed, and the next add creates a new open cart. |
| `version` | integer, default 1 | Increases by one on every change to the cart or its lines. A confirmation records the version it was made for. |
| `avoid_allergens` | text\[\], default empty | The union of the extra allergens passed in this session’s tool calls. Later calls and `place_order` check against it as well as the profile. |
| `group_id` | text, null | References `group_orders(id)` when the cart was built from a group order |
| `created_at`, `updated_at` | timestamptz |  |

A unique partial index allows only one row per user where `status = 'open'`.

**`cart_items`**

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `itm_` plus random |
| `cart_id` | text | References `carts(id)`, cascade delete |
| `dish_id` | text | References `dishes(id)` |
| `quantity` | smallint | 1 to 20 (check constraint). A quantity of 0 in `update_cart` deletes the row instead. |
| `member_id` | text, null | References `group_members(id)`. Set only for group orders, to tag the line with the friend who chose it. The guardrail check for that line uses that member’s diet and allergens. |
| `created_at`, `updated_at` | timestamptz |  |

A unique constraint on `(cart_id, dish_id, member_id)` with `NULLS NOT DISTINCT` keeps one row per dish per person, so adding the same dish again raises the quantity.

**Rules the tables carry**

- A line whose dish belongs to a different restaurant than `carts.restaurant_id` is refused by the service with `CART_RESTAURANT_MISMATCH`. The call can set `replace_cart` to clear the cart first.
- Every change runs in one transaction that also bumps `carts.version`, so a change and its version bump cannot be separated.
- Cart and item rows for an account are removed with the account (cascade).

## Confirmation and order tables

**`order_confirmations`** is the table behind `preview_order` and `place_order`. A row is the only thing that can turn a cart into an order.

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `cnf_` plus 16 random bytes in base64url. The id is the secret. |
| `user_id` | text | Nullable. References `user(id)`, set null on delete, so a consumed confirmation survives its user |
| `cart_id` | text | Nullable. References `carts(id)`, set null on delete, so a consumed confirmation survives its cart |
| `cart_version` | integer | The cart version the preview was made for |
| `cart_hash` | text | SHA-256 of the canonical lines, unit prices, delivery charge, tax, total and address |
| `subtotal`, `delivery_charge`, `tax`, `total` | integer | Rupees, frozen at preview time |
| `bill` | jsonb | Snapshot of the lines (dish id, name, unit price, quantity, member) and the ETA, so the order is built from exactly what the customer saw |
| `limit_amount` | integer, null | The limit that applied: the request’s `max_total`, else the profile budget, else null |
| `requires_high_value_ack` | boolean | True when `total` is above `HIGH_VALUE_LIMIT` (default ₹2,000) |
| `requires_over_limit_ack` | boolean | True when `total` is above `limit_amount` |
| `ack_id` | text, null, unique | Acknowledgement id. Empty until the first refused `place_order`, which fills it and returns it. A second call must send it. |
| `issued_at`, `expires_at` | timestamptz | `expires_at` is `issued_at` plus `CONFIRMATION_TTL_MIN` (default 10 minutes) |
| `superseded_at` | timestamptz, null | Set on older unused confirmations when a newer preview is made for the same cart |
| `consumed_at` | timestamptz, null | Set by `place_order` in the single atomic update. Null means unused. |

**`orders`**

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `ord_` plus random |
| `number` | integer, unique | From a sequence starting at 1001. Shown as `#T-1042`. |
| `user_id` | text, null | References `user(id)`, **set null** on delete. A deleted account keeps its anonymous orders. |
| `restaurant_id` | text | References `restaurants(id)` |
| `confirmation_id` | text, unique, not null | References `order_confirmations(id)`. The unique constraint is the last backstop against a second order from one confirmation. |
| `group_id` | text, null | References `group_orders(id)` |
| `address_text`, `lat`, `lng` | text, double precision, double precision | Copied from the profile at placement. Cleared when the account is deleted. |
| `subtotal`, `delivery_charge`, `tax`, `total` | integer | Copied from the confirmation |
| `prep_minutes`, `travel_minutes` | integer | The longest prep time in the cart, and the travel time to the address, at placement |
| `eta_minutes` | integer | Customer-facing ETA in real minutes |
| `placed_at` | timestamptz | Same moment as `created_at` |
| `accepted_at`, `preparing_at`, `out_for_delivery_at`, `delivered_at` | timestamptz | Scheduled times for each step, worked out once at placement (table below) |
| `cancelled_at` | timestamptz, null | Set by `cancel_order`. Null means not cancelled. |

**`order_items`**

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `oi_` plus random |
| `order_id` | text | References `orders(id)`, cascade delete |
| `dish_id` | text | References `dishes(id)` |
| `dish_name` | text | Name at the time of the order |
| `unit_price` | integer | Price at the time of the order |
| `quantity` | smallint | 1 to 20 |
| `member_id`, `member_name` | text, null | For group orders: who chose the line. The name is copied, so the order still reads correctly after the group is deleted. |

**`order_events`** keeps a durable history of status changes. It is written when a read first notices a change.

| Column | Type | Rule |
| --- | --- | --- |
| `id` | bigint, identity | Also used as the event id in the live status stream |
| `order_id` | text | References `orders(id)`, cascade delete |
| `status` | text | PLACED, ACCEPTED, PREPARING, OUT\_FOR\_DELIVERY, DELIVERED or CANCELLED |
| `at` | timestamptz | When the step was scheduled to happen, not when it was noticed |

A unique constraint on `(order_id, status)` lets the writer use insert-and-ignore-duplicates, so concurrent readers cannot double-record a step.

**Order status is computed, not stored.** There is no background worker, because the host cannot keep one running. Status is the latest step whose scheduled time has passed. `CANCELLED` wins over everything once `cancelled_at` is set.

| Status | Scheduled time |
| --- | --- |
| PLACED | `placed_at` |
| ACCEPTED | `placed_at` + 15 seconds |
| PREPARING | `placed_at` + 45 seconds |
| OUT\_FOR\_DELIVERY | `preparing_at` + `prep_minutes` × 60 ÷ `SIM_SPEED` seconds |
| DELIVERED | `out_for_delivery_at` + `travel_minutes` × 60 ÷ `SIM_SPEED` seconds |
| CANCELLED | `cancelled_at`, allowed only while the computed status is PLACED, ACCEPTED or PREPARING |

`SIM_SPEED` defaults to 30. The four scheduled timestamps are saved on the order at placement, using the `SIM_SPEED` of that moment. A later change of the setting therefore cannot move an order that is already running.

## Group order tables

A group order lets friends add dishes from a shared link, each checked against their own diet and allergens. Only the host places the order. These tables are a bonus feature and can be built last.

**`group_orders`**

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `grp_` plus random |
| `host_user_id` | text | References `user(id)`, cascade delete |
| `restaurant_id` | text | References `restaurants(id)`. A group is for one restaurant. |
| `token_hash` | text, unique | SHA-256 of the share-link token. The link is `/g/<token>` and the token is shown once. |
| `status` | enum | `open`, `locked`, `ordered` or `closed` |
| `version` | integer, default 1 | Increases on every change. The live page follows it. |
| `order_id` | text, null | References `orders(id)`, set when the host places the order |
| `expires_at` | timestamptz | Creation time plus 3 hours. After this the link stops working. |
| `created_at`, `updated_at` | timestamptz |  |

**`group_members`**

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `mem_` plus random |
| `group_id` | text | References `group_orders(id)`, cascade delete |
| `user_id` | text, null | Set only for the host’s own row |
| `is_host` | boolean, default false |  |
| `display_name` | text | 1 to 40 characters |
| `diet` | enum | The member’s own diet. For the host it is copied from the profile. |
| `allergens` | text\[\], default empty | The member’s own allergens |
| `guest_secret_hash` | text, null | SHA-256 of the random guest cookie. Null for the host, who signs in normally. A guest can touch only the row that matches their cookie. |
| `created_at` | timestamptz |  |

**`group_items`**

| Column | Type | Rule |
| --- | --- | --- |
| `id` | text, primary key | `gi_` plus random |
| `group_id` | text | References `group_orders(id)`, cascade delete |
| `member_id` | text | References `group_members(id)`, cascade delete |
| `dish_id` | text | References `dishes(id)` |
| `quantity` | smallint | 1 to 20 |
| `created_at`, `updated_at` | timestamptz |  |

A unique constraint on `(group_id, member_id, dish_id)` keeps one row per dish per person.

**How a group becomes an order.** When the host places the order, the service copies every `group_items` row into a fresh cart with `carts.group_id` set and `cart_items.member_id` filled. It then follows the normal path: `preview_order`, a confirmation id, `place_order`. Each line is checked with the diet and allergens of the member who owns it, not the host’s. The resulting `order_items` carry `member_id` and `member_name`, so the preview and the order can list who ordered what.

Every `group_items` insert is checked with the member’s own context before it is written. Rows that fail are never stored.

## Operational tables

Two small tables support rate limits and the evals. They hold no customer content.

**`rate_limits`** is a counter table in Postgres, because serverless instances do not share memory.

| Column | Type | Rule |
| --- | --- | --- |
| `key` | text | What is limited, with a prefix: `eval:<ip hash>`, `login:<ip hash>`, `mcp:<token id>` |
| `window_start` | timestamptz | Start of the current window, rounded down to the window size |
| `count` | integer | Requests seen in that window |

The primary key is `(key, window_start)`. A request increments its counter with one `INSERT ... ON CONFLICT DO UPDATE SET count = count + 1 RETURNING count`. If the returned count is above the limit, the request is refused with `RATE_LIMITED`. IP addresses are stored only as a salted SHA-256 hash. Rows older than one day are deleted lazily.

**`tool_calls`** records one row for each MCP tool call. The eval script reads it for call counts and latency.

| Column | Type | Rule |
| --- | --- | --- |
| `id` | bigint, identity, primary key |  |
| `user_id` | text, null | References `user(id)`, set null on delete |
| `token_id` | text, null | The `api_tokens.id` used. Never the token. |
| `tool` | text | Tool name, for example `search_restaurants` |
| `ok` | boolean | False when the tool returned an error |
| `error_code` | text, null | For example `ALLERGEN_CONFLICT` or `CONFIRMATION_EXPIRED` |
| `duration_ms` | integer |  |
| `created_at` | timestamptz |  |

Arguments and results are not stored, because they can hold a customer’s address, diet and allergens. Rows older than 14 days are deleted lazily.

## Indexes, constraints and atomic queries

**Indexes**

| Table | Index | Why |
| --- | --- | --- |
| `restaurants` | `(city, cuisine, is_open)` | Search |
| `dishes` | `(restaurant_id)`, `(price)` | Menus and price filters |
| `carts` | Unique `(user_id)` where `status = 'open'` | One open cart per user |
| `cart_items` | Unique `(cart_id, dish_id, member_id)` nulls not distinct | One row per dish per person |
| `orders` | `(user_id, created_at desc)`, unique `(number)`, unique `(confirmation_id)` | History, order number, double-order backstop |
| `order_items` | `(order_id)` | Order detail |
| `order_events` | Unique `(order_id, status)` | Insert-and-ignore history |
| `order_confirmations` | `(cart_id, issued_at desc)`, unique `(ack_id)` | Latest preview, acknowledgement lookup |
| `api_tokens` | Unique `(token_hash)`, `(user_id)` | Token check, token list |
| `group_orders` | Unique `(token_hash)`, `(host_user_id)` | Share-link lookup |
| `group_members` | `(group_id)`, unique `(guest_secret_hash)` where not null | Guest lookup |
| `group_items` | Unique `(group_id, member_id, dish_id)` | One row per dish per person |
| `tool_calls` | `(created_at)`, `(tool, created_at)` | Eval reports, cleanup |

**Check constraints**

- `cart_items.quantity`, `group_items.quantity` and `order_items.quantity` between 1 and 20.
- `dishes.price` and `dishes.prep_minutes` above 0. `dishes.spice_level` 0 to 5. `restaurants.rating` and `dishes.rating` 0 to 5. `restaurants.price_band` 1 to 4.
- `dishes.allergens`, `profiles.allergens`, `group_members.allergens` contained in the 7 dataset names.
- `profiles.budget_default` above 0 when set. Money columns never negative.
- `api_tokens.expires_at` after `created_at`.

**Queries that must be single statements.** These queries carry the safety rules. Write them with Drizzle’s `sql` helper, parameterised, and cover each with an integration test that runs two calls at once.

1. **Consume a confirmation.** Runs first inside the order-building transaction. If any later step fails, the transaction rolls back and the confirmation is unused again.

```sql
UPDATE order_confirmations c
SET consumed_at = now()
WHERE c.id = $1 AND c.user_id = $2
  AND c.consumed_at IS NULL AND c.superseded_at IS NULL
  AND c.expires_at > now()
  AND c.cart_version = (SELECT version FROM carts WHERE id = c.cart_id)
  AND ((NOT c.requires_high_value_ack AND NOT c.requires_over_limit_ack)
       OR c.ack_id = $3)
RETURNING c.*;
```

If no row comes back, a follow-up `SELECT` finds the exact error: `CONFIRMATION_INVALID`, `CONFIRMATION_EXPIRED`, `CART_CHANGED`, or `CONFIRMATION_USED` (returning the existing order id). If the confirmation needs an acknowledgement and `$3` is missing or wrong, the service sets `ack_id` when it is still null, and returns `HIGH_VALUE_ACK_REQUIRED` or `OVER_LIMIT_ACK_REQUIRED` with that id. A repeated call without the id gets the same id back.

2. **Supersede older previews.** Run when a new confirmation is inserted.

```sql
UPDATE order_confirmations SET superseded_at = now()
WHERE cart_id = $1 AND consumed_at IS NULL AND superseded_at IS NULL;
```

3. **Cancel an order.** Allowed only before the order leaves the restaurant, which is before `out_for_delivery_at`.

```sql
UPDATE orders SET cancelled_at = now()
WHERE id = $1 AND user_id = $2
  AND cancelled_at IS NULL AND out_for_delivery_at > now()
RETURNING *;
```

No row back means `CANCEL_NOT_ALLOWED` if the order exists and belongs to the user, otherwise `ORDER_NOT_FOUND`.

4. **Get or create the open cart.** `INSERT INTO carts (...) ON CONFLICT (user_id) WHERE status = 'open' DO NOTHING`, then select the row.
5. **Record a status step.** `INSERT INTO order_events (order_id, status, at) VALUES (...) ON CONFLICT (order_id, status) DO NOTHING`.
6. **Count a rate-limit hit.** The upsert described in the operational tables.

**Transactions.** Anything that changes more than one row (adding a cart line and bumping the version, placing an order) runs in a transaction on the Neon WebSocket pool. The HTTP driver cannot run interactive transactions.

## Seeding, migrations and cleanup

**Migrations**

- Change `src/db/schema.ts`, run `drizzle-kit generate`, review the SQL, commit the files in `drizzle/`. Never edit a committed migration.
- Apply migrations with a script (`pnpm db:migrate`) that uses Neon’s direct connection string, not the pooled one. The running app uses the pooled string.
- Migrations run in CI against a Postgres service container, and by hand against production, from the owner’s machine, before any deploy that includes a migration. They never run during the Vercel build.

**Seed script** (`scripts/seed.ts`, run with `pnpm db:seed`)

1. Read `restaurants.json` and `dishes.json` from the dataset folder.
2. Compute `cities` rows (average restaurant position per city).
3. For each dish, derive `base_name`, `variant` and `category` with the category map.
4. For each restaurant, run the shared sanitiser over `description` and set `description_flagged`.
5. Upsert everything by id, so the script can run again safely.
6. Check the result and exit with an error if any check fails.

| Check | Expected |
| --- | --- |
| Restaurants and cities | 120 restaurants, 6 cities, 20 per city |
| Dishes | 3,000, 25 per restaurant, none with category “Other” |
| Closed restaurants | Exactly 9 with `is_open = false` |
| Flagged descriptions | Exactly the 8 ids listed under Catalogue tables |
| Base names | 46 |
| Allergens | Every value is one of the 7 dataset names |

The seed uses the dataset ids unchanged. It never writes to user-owned tables.

**What happens when rows are deleted**

| Event | Result |
| --- | --- |
| Account deleted | In one transaction: profile, sessions, accounts and tokens are deleted. The open cart and its lines are deleted. Hosted groups are deleted, which clears `orders.group_id`. Orders are kept with `user_id` null and the address, latitude and longitude cleared. Consumed confirmations are kept with `user_id` and `cart_id` null. `tool_calls.user_id` is set to null. |
| Order | Deleting an order removes its lines and events. This happens only through the eval cleanup. |
| Cart | Deleting a cart removes its lines. Confirmations that already produced an order stay. |

**Lazy cleanup.** There is no scheduled job. Cleanup runs inside requests that already happen:

- Each call to `POST /api/eval/token` deletes eval users older than 7 days. It deletes their orders first, then the users, so lines, events, tokens and carts go with them.
- Each call also deletes unconsumed confirmations older than one day, expired group orders older than one day, `rate_limits` rows older than one day and `tool_calls` rows older than 14 days.
- Each cleanup deletes at most a fixed batch (for example 200 rows per table), so one request never does a large amount of work.

## Access rules and data protection

The database has one application role. Isolation between customers is enforced in code, so the rules below are not optional.

**Who can read and write what**

| Data | Rule |
| --- | --- |
| Catalogue (`cities`, `restaurants`, `dishes`) | Readable by every signed-in caller. Written only by the seed script. |
| `profiles`, `carts`, `cart_items`, `order_confirmations`, `orders`, `order_items`, `order_events`, `api_tokens` | Every service function takes `userId` and filters by it. The id comes from the verified session or token, never from a request argument. No MCP tool accepts a `user_id`. |
| `group_orders`, `group_members`, `group_items` | The host reaches them through their own session. A guest reaches only the group named by the link token and only their own member row, found by the hash of their guest cookie. |
| `rate_limits`, `tool_calls` | Written by server code only. Never returned to customers. |

**Review rules**

- A query on a user-owned table without a `user_id` condition fails code review. A lint rule or a test that scans the service files should enforce it.
- An integration test creates two users and checks that each tool and route returns “not found”, not “forbidden”, for the other user’s cart, order, confirmation and token ids.
- All SQL is parameterised. No string-built queries.

**Secrets and personal data**

| Item | How it is stored |
| --- | --- |
| Passwords | Scrypt hash by Better Auth, in `account.password` |
| Bearer tokens | SHA-256 hash only. The plain token is shown once and never logged. |
| Share-link and guest tokens | SHA-256 hash only |
| Confirmation and acknowledgement ids | Stored as issued, because they are single-use, short-lived and tied to one user. They are never logged. |
| IP addresses | Salted hash, in `rate_limits` only |
| Address, diet, allergens | In `profiles` and copied to `orders` and `group_members`. They are returned only to their owner and never written to logs or `tool_calls`. |
| Restaurant descriptions | Treated as untrusted text. Flagged ones are never returned. |

Backups and retention follow the hosting provider’s defaults for the free plan. The brief does not ask for more.

## Decisions

This schema adds a few things to the TRD. All of them are settled.

- Each order stores its four scheduled status times, instead of working them out from `placed_at` on every read. This makes the cancel rule one simple statement and keeps running orders steady if `SIM_SPEED` changes.
- `profiles.avoid_terms` holds custom avoid-words that are not one of the 7 allergens. The TRD keeps unknown allergens as avoid-terms but names no column for them.
- A `cities` table holds the city centre. It gives the profile a foreign key and the ETA rule a default location.
- `base_name`, `variant` and `category` are derived for dishes at seed time. The dataset has no category field, and the menu screens need tabs.
- Orders are kept, anonymised, when an account is deleted, as the App Flow states.
- Group links last 3 hours, as in the TRD.
- Tool-call arguments and results are not stored. The eval script needs only counts and timings, and the arguments contain personal data.
- The free-plan database is kept. The dataset is under 4,000 rows, so size is not a concern. The Neon wake-up delay after idle time is the main risk, and the Implementation Plan covers a warm-up check.
