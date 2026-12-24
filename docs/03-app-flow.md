# Twiggy Genie App Flow

Dec 23, 2026 · @ANKIT KUMAR

## Navigation map

*Diagram: Home is the hub: menu, cart and checkout run left to right (navigation map · 14 screens)*

S1 Landing · public page\
S2 / S3 · sign up, log in\
S4 Onboarding · once per user\
new users\
returning users\
S5 Home · search, filters\
S6 Menu · dishes and ADD\
S7 Cart · items, totals\
S8 Checkout · preview, place\
S10 Tracking · live status\
Ask Genie\
Start group order\
place for everyone\
open an order\
S11 Genie · chat and voice\
S14 Group · shared link\
S9 Orders · history\
Account screens, opened from the profile menu · S12 Profile · diet, allergens · S13 Connect · MCP URL, token · profile link

A new customer goes through S4 once and then lands on Home. From Home the shop path runs left to right to checkout and tracking. Genie and group orders branch off Home and the menu. Orders, Profile and Connect are reached from the profile menu.

## Screen inventory

The app has 14 screens. Everything except the landing page, login, sign-up and group links needs a signed-in customer, because search results depend on the customer’s diet and allergens. A customer with an incomplete profile is sent to onboarding first.

| ID | Screen | Route | Who can open it | Purpose |
| --- | --- | --- | --- | --- |
| S1 | Landing | `/` | Anyone. A signed-in customer is redirected to S5. | Explain the product and lead to sign-up or login |
| S2 | Sign up | `/signup` | Signed-out | Create an account with email and password, or Google |
| S3 | Log in | `/login` | Signed-out | Sign in and return to the page asked for (`?next=`) |
| S4 | Onboarding | `/onboarding` | Signed-in, profile incomplete | Collect address, city, diet, allergens and default budget |
| S5 | Home and search | `/home` | Signed-in | Browse and search restaurants with filters. Query parameters hold the filters. |
| S6 | Restaurant menu | `/restaurants/[id]` | Signed-in | Read a menu, see which dishes are blocked for this customer, add to cart |
| S7 | Cart | `/cart` | Signed-in | Review and edit the cart. On desktop the same content is a side panel on S5, S6 and S10. |
| S8 | Checkout | `/checkout` | Signed-in, cart not empty | Preview the bill, confirm the order, handle the second confirmation |
| S9 | Orders | `/orders` | Signed-in | List past and current orders |
| S10 | Order tracking | `/orders/[id]` | Signed-in, owner only | Live status timeline, ETA, cancel |
| S11 | Genie chat | `/genie` | Signed-in | Order by conversation with a live cart panel |
| S12 | Profile | `/profile` | Signed-in | Edit profile and view order preferences |
| S13 | Connect an assistant | `/connect` | Signed-in | Show the MCP URL, create and copy a token, copy setup snippets, revoke tokens |
| S14 | Group order | `/g/[token]` | Anyone with the link. The host must be signed in. | Friends add dishes to one shared cart (bonus) |

A 404 page and a generic error page complete the set. Both offer a link back to S5, or to S1 for signed-out visitors.

**Global elements** appear on every signed-in screen:

| Element | Behaviour |
| --- | --- |
| Top bar (desktop) | Logo (goes to S5), address pill showing city and area text (opens S12), search box (goes to S5 with `q`), **Genie** link (S11), cart icon with item count (opens the cart panel), profile menu (Profile, Connect, Orders, Log out) |
| Bottom tabs (phone) | Home (S5), Genie (S11), Cart (S7), Orders (S9), Profile (S12) |
| Cart panel | A right-hand panel on desktop with lines, quantity steppers, bill and a **Review order** button. A full page on phone (S7). |
| Toast | Short confirmations such as “Added to cart” and non-blocking errors. Disappears after 4 seconds. |
| Active order bar | When an order is not yet delivered, a thin bar under the top bar shows its status and links to S10 |

**Route guards.** Any route not marked public redirects a signed-out visitor to `/login?next=<route>`. A signed-in customer with an incomplete profile is redirected to `/onboarding` from every other signed-in route. Opening someone else’s order shows the standard “not found” page.

## Journeys

Each journey names the screens (S1 to S14) it passes through. The detail of each screen follows in the later sections.

**J1. First order on the website**

1. The visitor opens S1, chooses **Sign up**, and creates an account on S2.
2. S4 asks for address, city, diet, allergens and default budget. **Save and continue** opens S5.
3. On S5 the visitor searches or taps cuisine and filter chips. Results already hide dishes the profile forbids, and say how many were hidden.
4. A restaurant card opens S6. Tapping **ADD** on a dish puts it in the cart panel.
5. **Review order** opens S8. The bill appears, with a **Place order** button.
6. **Place order** creates the order and opens S10, where the status timeline moves on its own until DELIVERED.

**J2. First order through Genie (the core journey)**

1. A signed-in customer opens S11 and types “something spicy under ₹300 that arrives in 30 minutes, no peanuts, I’m vegetarian”.
2. Genie shows its steps (“Searching restaurants”) and then up to three dish cards, each with price, spice, ETA and an **Add** button.
3. The customer says “the second one” or taps **Add**. The cart panel on the right updates at once.
4. Genie shows a preview card: lines, delivery charge, tax, total, ETA and address, with **Place order** and **Change** buttons.
5. The customer taps **Place order**, or types “yes”. The order is placed, and a tracking card appears in the chat and updates live.

**J3. Repeat order**

1. On S11, Genie may open with “Your usual from Royal Point 3?” when order history shows a pattern.
2. On S9 and S10, **Order again** copies the same dishes into the cart. Dishes that are now blocked, or whose restaurant is closed, are skipped and listed.
3. The customer continues from S8.

**J4. Judge or tester connects an assistant**

1. Option A, no login: call `POST /api/eval/token` and paste the returned token into MCP Inspector, Cursor or Claude Code as `Authorization: Bearer <token>`.
2. Option B, with the website: sign up, open S13, choose **Create token**, and copy it. It is shown once.
3. S13 shows the MCP URL and copy buttons for each client’s setup snippet.
4. The tester runs `tools/list`, then the order flow. The same cart and orders appear on S9 when signed in as that user.

**J5. Voice order (bonus)**

1. On S11 the customer taps the microphone and speaks in Hinglish for up to 30 seconds.
2. The transcript appears in the message box, editable. **Send** submits it.
3. Genie replies with full text on screen and plays a one or two sentence spoken summary.
4. Placing the order still needs a tap on **Place order**.

**J6. Group order (bonus)**

1. On S6 the host taps **Start group order**. S14 opens in host mode with a **Copy link** button.
2. Each friend opens the link, enters a name, diet and allergens, then adds their dishes. Blocked dishes show the reason.
3. The host sees every friend’s items arrive live, grouped by person.
4. The host taps **Place order for everyone**, which opens S8 with a preview that lists who ordered what. Confirming works as in J1.

## Accounts and connecting an assistant

**S2 Sign up and S3 Log in**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Email and password fields | Password needs at least 8 characters. A show/hide toggle sits inside the field. | Account is created and the session cookie is set. New users go to S4, returning users to S5. | Inline message under the field: “Enter a valid email”, “Password must be 8+ characters”. |
| **Sign up** and **Log in** buttons | Disabled while the request runs, with a spinner. | Redirect as above. | “This email is already registered. Log in instead.” or “Wrong email or password.” The message never says which one was wrong. |
| **Continue with Google** | Starts the Google sign-in. Shown as an extra, below the email form. | Same as above. | If Google is not configured or cancelled, the page stays and shows “Google sign-in did not finish. Use email instead.” |
| Link between S2 and S3 | “Already have an account? Log in” and the reverse. | Switches screen. | None. |
| Too many attempts | After 5 failed attempts in a minute the form shows a short wait. | The form unlocks after the wait. | “Too many tries. Please wait a minute.” |

**S4 Onboarding (one screen, shown once)**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| City | Dropdown of the 6 dataset cities. Required. | Saved to the profile. | “Pick a city to continue.” |
| Address | One free-text line, shown on the checkout. Optional, pre-filled with the city centre label. | Saved. | Blank is allowed and falls back to the city centre. |
| Diet | Four large buttons: Veg, Jain, Eggetarian, Non-veg. One must be chosen. | Saved. Every later screen filters by it. | “Choose a diet. We use it to keep you safe.” |
| Allergens | Seven chips (dairy, gluten, soy, peanut, tree nut, egg, shellfish) plus an “Other” text box for custom terms. Optional. | Saved. Unknown terms are kept as avoid-terms. | None. |
| Default budget | Optional number in rupees. | Saved. Used as the default limit. | “Enter a number above 0.” |
| **Save and continue** | Saves the profile and opens S5. | S5 opens with the filters on. | If the save fails, the form stays filled and shows a retry message. |

**S12 Profile**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Same fields as S4 | Editable. Changes apply to the next search at once. | Toast “Profile saved”. | Same messages as S4. |
| Saved addresses | One line in version 1. | Saved. | None. |
| **Log out** | Ends the session and opens S1. | S1 opens. | None. |
| **Delete my account** | Asks for confirmation, then removes the account, carts and tokens. Orders are anonymised. | S1 opens with “Account deleted”. | “Could not delete. Try again.” |

**S13 Connect an assistant**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| MCP URL | Read-only field showing `<site>/mcp` with a **Copy** button. | Copy shows “Copied” for 2 seconds. | If the clipboard is blocked, the text is selected so the user can copy it by hand. |
| **Create token** | Makes a 90-day user token and shows it once in a box with **Copy**. A warning says it cannot be shown again. | Token appears. The list below gains a row. | “Could not create a token.” after a failed request. |
| Token list | Shows name, created date, last used, expiry and a **Revoke** button. Hashes are never shown. | Revoke asks to confirm, then the row disappears and that token stops working at once. | Empty state: “No tokens yet. Create one to connect an assistant.” |
| Setup snippets | Tabs for Claude, Cursor and MCP Inspector, each with the config filled with the MCP URL and a placeholder for the token. | Copy buttons per snippet. | None. |
| Test token endpoint | A `curl` example for `POST /api/eval/token`, with a body that carries diet, allergens, city and budget. | Copy button. | None. |
| Preferences used by the token | A line stating that assistants using a user token see this user’s profile, with a link to S12. | Link opens S12. | None. |

## Browsing: home, search and restaurant menu

**S5 Home and search**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Greeting strip | Shows city, the weather line (for example “Rainy, 24°C”) and a time-of-day suggestion such as “Chai and pakoras?”. | Tapping a suggestion fills the search. | If the weather call fails the line is hidden. Nothing else changes. |
| Search box | Searches restaurant names, cuisines and dish names. Results update after the user stops typing for 300 ms. | Restaurant cards appear in the grid. | “No restaurants match. Try another word or clear the filters.” |
| Filter chips | Cuisine, Veg only, Rating 4+, Under ₹ budget, Fast delivery (30 min or less), Open now. Chips are stored in the URL, for example `/home?cuisine=biryani&maxEta=30`. | The grid refreshes. A line states “3 dishes hidden for your allergens” when relevant. | If the filters give zero results, the empty state offers **Clear filters**. |
| Restaurant card | Shows name, cuisines, rating, price band, ETA and a closed badge when `is_open` is false. | Opens S6. | Closed restaurants stay in the list, greyed, with the label “Closed now”. |
| Loading | Eight grey card placeholders. | Replaced by the real cards. | After 8 seconds of waiting, a “Still loading...” line and a **Retry** button. |
| Genie shortcut | A floating **Ask Genie** button opens S11. | S11 opens with the current search as the first message if any. | None. |

**S6 Restaurant menu**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Header | Name, cuisines, rating, ETA, price band, and a **Start group order** button. | Visible at once. | None. |
| Closed banner | A red bar above the menu: “Closed now. You can browse but not order.” All **ADD** buttons are disabled. | Visible only when `is_open` is false. | None. |
| Category tabs | Sticky tabs by dish category. Tapping scrolls to that section. | Section scrolls into view. | Empty restaurant menu: “No dishes listed.” |
| Dish row | Shows name, variant, veg mark (green, red or brown dot), spice level, price and **ADD**. | **ADD** puts one in the cart and turns into a − 1 + stepper. | The cart panel shows “Add failed, try again” on a server error. |
| Blocked dish | A dish that breaks the diet or allergen rules is greyed, **ADD** is replaced by a lock badge and the reason, for example “Contains peanut”. A link “Show anyway” is not offered. | Visible in the list so the customer knows it was seen. | None. |
| Restaurant description | Text is shown only after the sanitiser. If it matched an injection pattern the line is left out and the page shows nothing in its place. | Normal text appears. | A hidden description never produces a warning to the customer. |
| Different restaurant in cart | If the cart holds another restaurant, **ADD** opens a dialog: “Start a new cart? Your cart from \<name> will be cleared.” with **Cancel** and **Start new cart**. | New cart begins. | **Cancel** keeps the old cart. |
| Search in menu | A box above the tabs filters dishes by name. | List narrows. | “No dishes match.” |

## Cart and checkout

The cart is stored on the server, so the website, Genie and any MCP client all see the same cart for one user.

**S7 Cart (full page and side panel)**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Restaurant line | Name and ETA for the cart’s restaurant. | Visible when the cart has items. | None. |
| Item row | Name, variant, price, stepper (− and +) and a remove icon. Changes are saved at once. | Totals update within a moment. | If a save fails the row returns to its old value and a toast says “Could not update the cart”. |
| Blocked item after a profile change | If the profile changed and an item is now blocked, the row turns red with the reason and **Remove**. **Review order** stays disabled until it is removed. | Row disappears, button unlocks. | None. |
| Bill summary | Item total, delivery charge, tax and total payable. Shows “Estimated” until the preview. | Numbers match the preview exactly. | None. |
| Budget bar | If the profile has a budget, a thin bar shows total against it. Over budget turns the bar amber and states the difference. | Visible only when a budget is set. | Over budget does not block, but the preview says so. |
| **Review order** | Calls the preview and opens S8. | S8 opens. | Dish unavailable, restaurant closed or cart empty: the message from the server appears above the button. |
| Empty cart | Illustration and “Your cart is empty” with **Browse restaurants**. | Opens S5. | None. |

**S8 Checkout (the first confirmation)**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Delivery address | Shows the profile address (read only) with a link to S12. The address cannot be edited here. | Visible. | If empty: “Using city centre of \<city>”. |
| Order summary | Lines, delivery charge, tax, total, ETA and a short list of the customer’s allergens that were checked. | Visible after the preview call. | “Could not prepare your order. Go back to the cart.” |
| Confirmation timer | A line “Confirm within 10 minutes” with a countdown. | Countdown runs. | At zero the button changes to **Refresh order**, which asks for a new preview. |
| **Place order** | Sends the confirmation id from the preview. Disabled while running. | Order is created and S10 opens. | See the error list below. |
| **Back to cart** | Returns to S7. | Cart unchanged. | None. |

**Second confirmation (orders above ₹2,000 or over the customer’s limit)**

When the first **Place order** is answered with `HIGH_VALUE_ACK_REQUIRED` or `OVER_LIMIT_ACK_REQUIRED`, the page does not place the order. A modal opens.

| Element | Behaviour |
| --- | --- |
| Title | “Please confirm this large order” or “This is over your limit of ₹X”. |
| Body | The total, the limit and how far over it is, in plain words. |
| **Yes, place it** | Sends **Place order** again with the `acknowledgement_id`. The order is created and S10 opens. |
| **Cancel** | Closes the modal. The cart and the preview stay as they were. |

In Genie the same two-step happens in the chat: Genie asks the question in words, shows the same two buttons, and passes the id only after the customer taps or types yes.

**Errors on S8**

| Server code | What the customer sees | What the button does |
| --- | --- | --- |
| `CONFIRMATION_EXPIRED` | “This order preview timed out.” | **Refresh order** makes a new preview. |
| `CART_CHANGED` | “Your cart changed. Please review it again.” | Returns to S7. |
| `CONFIRMATION_USED` | “This order was already placed.” | Opens that order on S10. |
| `RESTAURANT_CLOSED` | “\<Name> just closed.” | Returns to S7. |
| `DISH_BLOCKED` | “One item no longer matches your profile.” | Returns to S7 with the row highlighted. |
| Network error | “No connection. Your order was not placed.” | **Try again** repeats the same request. The confirmation id makes a repeat safe. |

**Success state:** S10 opens with the heading “Order placed”, the order number and the first status “Order accepted”. The cart is empty.

## Genie chat (S11)

**Layout.** On a wide screen, the chat takes the left two thirds and the live cart panel the right third. On a phone the cart panel becomes a bottom bar showing item count and total; tapping it opens the cart as a sheet. The message box sits at the bottom with a microphone button and a send button.

**Message types**

| Type | What it looks like | Behaviour |
| --- | --- | --- |
| Customer message | Right-aligned bubble. | Appears at once. Editing is not offered. |
| Genie text | Left-aligned bubble. Text streams in as it is written. | A **Stop** button replaces **Send** while streaming. |
| Tool-call trace | A small chip row above the answer: “Searching restaurants”, “Reading menu”, “Updating cart”. Each chip opens to show the tool name, the arguments and the result summary. | Chips switch from a spinner to a tick when the call ends, or to a red mark on failure. |
| Dish cards | Up to three cards in a row with name, restaurant, price, spice, ETA and **Add**. | **Add** updates the cart panel and Genie notes it. |
| Clarifying question | A normal bubble, with up to three tap-to-answer chips when the answers are few. | The tap sends the chip text as the next message. |
| Preview card | Lines, delivery charge, tax, total, ETA, address, and the buttons **Place order** and **Change**. | **Place order** is the only button that places an order. |
| Order status card | Shows the live status timeline from S10 in a compact form. | Updates by itself until DELIVERED or CANCELLED. |
| Notice | A grey line such as “I left out 2 dishes that contain peanut.” | Shown whenever the guardrails removed results. |

**How Genie decides between asking and acting**

Genie follows the same order every turn. The first rule that applies decides.

1. **Blocked.** Every candidate fails the customer’s diet, allergen, closed-restaurant or budget rules (a peanut allergy and only peanut dishes). Genie says what was blocked and why, then offers the nearest safe alternative from a real search. It does not ask a question.
2. **Ambiguous target.** An edit such as “make it two” or “remove that” fits more than one cart line or none, or a dish name matches several dishes. Genie asks exactly one question and lists the choices.
3. **Missing essentials.** There is no cuisine, dish, mood or budget, and the profile cannot fill it in (“something nice”). Genie asks exactly one question and skips what the profile already answers.
4. **Over the limit.** The total is above ₹2,000 or the limit the customer stated. Genie shows the bill, names the amount and asks again.
5. **Otherwise act.** Everything needed is known, so Genie calls the tools, then shows the cart and the preview. Placing or cancelling an order still waits for the customer’s tap or a clear yes to that exact preview.

**Corrections and edits**

| The customer says | Genie does |
| --- | --- |
| “order two paneer, no no, 1 paneer and 1 chicken” | Treats the last statement as the real one, sets paneer to 1 and adds 1 chicken. Both lines are shown. If the profile is vegetarian it declines the chicken and says why. |
| “make it two” | Applies to the item most recently discussed. If two items were just discussed, asks “Which one, the paneer or the rice?”. |
| “swap the paneer for something less spicy” | Searches the same restaurant for a dish with lower spice, shows the best one, and swaps after the customer agrees. |
| “remove the dessert” | Removes it and shows the new total. |
| “cancel it” | Asks which order if there is more than one that can be cancelled, then calls cancel and reports the result. |
| A message in Hinglish | Answers in the same style. Allergen words such as moongfali or anda are understood. |

**Failures and limits in the chat**

| Situation | What the customer sees |
| --- | --- |
| The model service is busy (429) | “Genie is busy right now. Please try again in a moment.” with a **Retry** button. Nothing in the cart changes. |
| A tool call fails | The chip turns red. Genie says what failed in plain words and does not guess. |
| Step limit reached | “I could not finish that in one go. Here is what I have so far.” with the partial result. |
| Session token expired | The page quietly asks for a new session token. If that fails, a sign-in prompt appears and the draft message is kept. |
| Empty chat | Four starter chips such as “Something spicy under ₹300”, “Veg dinner for two”, “Where is my order?” and “Mujhe kuch meetha chahiye”. |

**One chat turn, drawn**

The picture below follows a single message from the customer’s keyboard to the screen. The five checks are the same ones the TRD lists.

*Diagram: One chat turn: the first matching check decides whether Genie asks or acts (one chat turn · 5 checks, 1 tool loop)*

Customer message · typed, or voice turned to text\
Genie chat route · uses a 15-minute session token\
Genie model · reads message, profile, cart\
first check that matches wins\
1 Blocked · say why, offer · a safe option\
2 Ambiguous · one question · with choices\
3 Missing · one question, · skip known info\
4 Over limit · show the bill, · ask again\
5 Otherwise · call tools and · show preview\
up to 8 steps\
MCP tool · guardrails · check each dish\
chips, cart update\
What the customer sees · text streams in, tool chips, dish cards, preview card, cart panel

A tool call that changes the cart or places an order always returns to the model, which then writes the reply. Only check 5 calls tools without waiting for the customer, and even there placing or cancelling an order is never one of those calls.

## Orders

**S9 Orders (history)**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Tabs | **Active** and **Past**. Active shows anything not DELIVERED or CANCELLED. | List shows the right orders. | Empty: “No active orders” or “No past orders yet” with **Browse restaurants**. |
| Order card | Restaurant, items in short form, total, date and a status badge. | Tapping opens S10. | None. |
| **Order again** | Copies the dishes to the cart. Blocked dishes and closed restaurants are skipped and named in a toast. | Cart opens on S7. | “Nothing could be added.” if every dish was skipped. |
| Loading | Three grey card placeholders. | Replaced by cards. | “Could not load your orders.” with **Retry**. |

**S10 Order tracking**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Status timeline | Five steps: Accepted, Preparing, Out for delivery, Delivered, plus Cancelled as a separate end. The current step is filled and pulses. | Updates live from the event stream without a page reload. | If the stream drops, the page reconnects. After 10 seconds without a connection a small note says “Reconnecting...” and the page polls instead. |
| ETA | “Arriving in about 18 min”, counting down. At DELIVERED it shows the delivered time. | Visible while active. | If the ETA is unknown the line is hidden. |
| Items and bill | Same layout as S8, read only. | Visible. | None. |
| **Cancel order** | Shown only before OUT\_FOR\_DELIVERY. Opens a confirm dialog. | Status turns to Cancelled and the button disappears. | After pickup the button is hidden and the page says “This order is already on its way and can’t be cancelled.” |
| **Order again** | Same as on S9. | Cart opens. | Same as S9. |
| Wrong or foreign order id | Opens a not-found page. | None. | “We could not find this order.” with a link to S9. |

**Active order bar.** While an order is active, a thin bar is pinned above the bottom tabs on every signed-in screen: “Order #T-1042 · Preparing · 18 min”. Tapping it opens S10. It disappears at DELIVERED or CANCELLED.

## Bonus screens: voice and group order

**Voice in Genie (S11)**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Microphone button | Tap to start, tap again to stop. Recording ends by itself after 30 seconds. A pulsing ring and a timer show that it is listening. | The audio goes to the speech-to-text service (Sarvam Saaras). The text fills the message box, editable. | Permission refused: “Microphone access is off. You can type instead.” No microphone: the button is hidden. |
| Transcript | Appears in the message box. The customer can fix it, then **Send**. Hinglish is kept as spoken, not translated. | Message is sent as normal text. | If nothing was heard: “I did not catch that. Try again.” |
| Spoken summary | After a reply, a short one or two sentence summary is read aloud by the text-to-speech service (Sarvam Bulbul). The full text stays on screen. | A speaker icon on the message shows playing and can be tapped to stop or replay. | If speech service fails the text is shown without sound and a small icon says “Voice unavailable”. |
| Voice toggle | A setting “Speak replies” in the chat header. Off by default on the first visit. | Remembered in the browser. | None. |
| Safety | Placing an order is never done by voice alone. The preview card still needs a tap on **Place order**. | Order is placed after the tap. | None. |

**Group order host view (S14, signed in as host)**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Start | **Start group order** on S6 creates a group for that restaurant and opens S14. The link expires after 3 hours or when the order is placed. | A link with an unguessable token appears with **Copy link**. | “Could not start a group order.” |
| Participant list | Each friend appears with their name and a count of items, live. | New people and items appear within a few seconds. | Empty: “Waiting for friends. Share the link.” |
| Items by person | Under each name, their dishes and subtotal. The host can remove any item. | Totals update. | None. |
| **Lock group** | Stops new additions. | The page shows “Locked”. | None. |
| **Place order for everyone** | Builds one cart, shows the preview with items grouped by person, and follows S8. | Order is created. Everyone on the link sees the tracking card. | If someone’s item is blocked for the host’s profile, it is listed and left out only after the host agrees. |

**Group order guest view (S14, opened from the link, no account needed)**

| Element | Behaviour | Success | Error or empty |
| --- | --- | --- | --- |
| Join form | Name, diet and allergens. These apply only to this guest’s choices and are not saved to any profile. | Menu opens. | “Enter a name to continue.” |
| Menu | Same as S6, but filtered by the guest’s own diet and allergens. Blocked dishes show the reason. | **ADD** puts the dish under this guest’s name. | If the group is locked: “The host has locked this order.” |
| Group summary | A read-only list of what everyone has chosen and the running total. | Updates live. | None. |
| Expired or invalid link | A page with “This group order is no longer open.” | None. | Offers a link to S1. |
| Who pays | Version 1 does not split payment. The host places and pays the whole order. A line on the page says so. | None. | None. |

**Suggestions by time and weather.** The greeting strip on S5 and the first Genie message use the time of day and the city’s weather. For example, rain in the evening suggests hot snacks and chai, and a hot afternoon suggests cold drinks and desserts. Suggestions are only a starting phrase. They never add anything to the cart, and every dish still goes through the diet and allergen filter.

## States and errors

Every screen follows the same rules, so the coding agent builds them once as shared components.

| State | Rule | Example text |
| --- | --- | --- |
| Loading | Grey placeholders that match the final layout. After 8 seconds add a “Still loading...” line and **Retry**. No full-page spinners. | “Still loading...” |
| Empty | An icon, one sentence on why it is empty, and one button that fixes it. | “Your cart is empty” and **Browse restaurants** |
| Recoverable error | A message in plain words, what was not done, and a **Retry** button. Nothing is left half-done. | “Could not update the cart. Your cart was not changed.” |
| Form error | Shown under the field, in red, with an icon. The field keeps what was typed. | “Enter a valid email” |
| Success | A toast for 3 seconds, or a full state when the step ends a flow. | “Profile saved” |
| Offline | A thin bar at the top: “You are offline. Changes will not be saved.” Buttons that need the network are disabled. | — |
| Session expired | Silent refresh once. If it fails, S3 opens with “Please log in again” and the page returns to where the customer was. | “Please log in again” |
| Too many requests (429) | A calm message and a wait. Never a stack trace or the word “quota”. | “Genie is busy right now. Please try again in a moment.” |
| Server error (5xx) | Same as recoverable error. A short reference code is shown in small print for support. | “Something went wrong. Ref 7F3A.” |
| Not found | A page with a link home. | “We could not find this page.” |

**Safety states that the customer can see**

| Situation | Where | What is shown |
| --- | --- | --- |
| Dish breaks diet or allergen | S5, S6, S7, S11 | The dish is hidden or greyed, with the reason, for example “Contains peanut”. A summary count is shown on lists. |
| Restaurant closed | S5, S6, S11 | “Closed now” badge. Ordering is disabled. Genie suggests an open restaurant with similar food. |
| Dish not sold in this city | S11 | “That dish is not available in \<city>. Here is something close.” |
| Restaurant description with hidden instructions | S6, S11 | Text is left out. Nothing is shown about why. The customer is never told to trust or ignore it. |
| Order over limit | S8, S11 | The second confirmation described in the Cart and checkout section. |
| Order cannot be cancelled | S10, S11 | “This order is already on its way and can’t be cancelled.” |

**Accessibility rules that apply to all screens.** Every button has a text label or an accessible name. Status is never shown by colour alone (the veg mark and status steps also carry text). Focus is visible and the modal traps focus. The chat area announces new messages politely to screen readers. Tap targets are at least 44 px high.

## Decisions

These are settled. The coding agent follows them without asking.

- A group order does not split the payment. The host pays for everything in version 1.
- Guests in a group order need no account. A name is enough.
- Voice replies are on by default on the first visit and remembered afterwards.
- “Order again” skips a blocked dish and tells the customer which dishes were left out.
- The cart panel shows on S5 and S6 for a signed-in user: a side panel on wide screens and a bottom bar on phones.
- Home is the first screen after login. Genie is one tap away.
- A cart holds one restaurant. A dish from another restaurant is refused, and Genie asks whether to start a new cart.
- Removing an item works by chat, by voice and from the cart panel. Quantity 0 through `update_cart` removes the line.
