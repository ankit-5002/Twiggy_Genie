# Twiggy Genie UI/UX Design Brief

Dec 23, 2026 · @ANKIT KUMAR

Twiggy Genie should feel like the food apps people already use: bright food photos, large tap targets, a sticky cart and quick filters. The one thing that is new is Genie, and it must sit beside the shop, not replace it. This brief tells a coding agent how every screen should look. The screens and flows are in the App Flow document, and the data rules are in the PRD and TRD.

## Design principles

1. **Food first.** Dish and restaurant cards lead with a large picture or a colour block. Text is short. Prices are always visible.
2. **Familiar patterns.** Search at the top, chip filters under it, restaurant cards in a grid, a veg mark on every dish, a sticky cart. A visitor who has used a food app should not need a tutorial.
3. **Safety is visible, not scary.** A dish that breaks the customer’s diet or allergens is greyed with a short reason. It is never hidden without a count, and never shown with a warning colour that looks like an error.
4. **One primary action per screen.** Each screen has one filled button (Add, Review order, Place order). Everything else is outlined or a text link.
5. **Genie shows its work.** Tool-call chips, dish cards and the cart panel make the agent’s steps readable. A judge or customer can see what it did without reading logs.
6. **Fast on a phone.** Most customers order on a phone. Design for 360 px wide first, then widen.

**Inspired by, not copied from.** The layout ideas come from common food-delivery apps. The name, colours, logo and illustrations are Twiggy’s own. Do not use any real brand’s logo, mascot, wordmark or photography.

**Avoid**

- Dark patterns such as pre-ticked extras, countdown pressure or hidden fees. The bill is always shown in full before the final button.
- Warning red for dietary blocks. Red is kept for real errors.
- Long paragraphs on cards. Two lines at most.
- Auto-playing sound. Spoken replies only play after the customer has turned voice on.

## Visual identity

The look is warm and light: a white page, a tomato-orange accent, and food colour blocks. Version 1 has a light theme only. A dark theme is out of scope.

**Colour tokens**

| Token | Value | Used for |
| --- | --- | --- |
| `--brand` | `#D4400C` | Primary buttons, active tab, links, price emphasis. White text on it passes 4.5:1. |
| `--brand-hover` | `#B8350A` | Hover and pressed state of brand elements |
| `--brand-tint` | `#FFF1EA` | Selected chip background, Genie user bubble, highlight rows |
| `--ink` | `#1F2328` | Body and heading text |
| `--ink-muted` | `#5B6470` | Secondary text, captions, placeholders |
| `--line` | `#E5E7EB` | Borders, dividers |
| `--surface` | `#FFFFFF` | Page and cards |
| `--surface-warm` | `#F7F5F2` | Page sections, Genie bubble, cart panel background |
| `--veg` | `#0F8A3C` | Veg mark |
| `--egg` | `#C77700` | Egg mark |
| `--nonveg` | `#9B2C1B` | Non-veg mark |
| `--success` | `#1E7A3A` on `#E7F6EC` | Order placed, delivered, tick on a finished tool chip |
| `--warning` | `#8A5A00` on `#FFF4D6` | Over budget, closing soon, order above ₹2,000 notice |
| `--error` | `#B42318` on `#FEECEA` | Failed requests, form errors |
| `--blocked` | `#5B6470` on `#F1F3F5` | Dish blocked by diet or allergen. A calm grey, not red. |

**Type**

| Role | Size and weight | Notes |
| --- | --- | --- |
| Display | 32 px / 700 | Landing headline only |
| Heading 1 | 24 px / 700 | Screen titles |
| Heading 2 | 20 px / 600 | Section titles, restaurant name |
| Body | 16 px / 400 | Default text. Line height 1.5. |
| Small | 14 px / 400 | Card details, table cells, chips |
| Caption | 12 px / 500 | Badges, hints, timestamps |

The font is Inter, loaded with `next/font` and falling back to the system font. Prices use tabular numbers so columns line up. Never go below 12 px.

**Spacing, shape and depth**

- Spacing scale is 4 px steps: 4, 8, 12, 16, 24, 32, 48. Screen side padding is 16 px on a phone and 24 px from 768 px up.
- Corner radius: 16 px for cards and sheets, 10 px for buttons and inputs, full round for chips and badges.
- Shadow: cards use `0 1px 3px rgba(0,0,0,.08)`. Sheets, menus and modals use `0 8px 24px rgba(0,0,0,.12)`. No other shadows.
- Borders are 1 px `--line`. A focused element gets a 2 px `--brand` outline with a 2 px gap.

**Icons and imagery**

- Icons come from `lucide-react`, 20 px, stroke 1.75, in `--ink` or `--ink-muted`.
- The dataset has no photos. Restaurant and dish covers are drawn by code: a rounded colour block taken from a palette of eight warm tints, chosen by a hash of the restaurant id, with the cuisine’s first letter or an icon in the middle. The same restaurant always gets the same colour. Real photos can replace them later without changing the layout.
- Illustrations for empty states are simple line drawings in `--ink-muted` with one `--brand` accent. Draw them as inline SVG.

## Layout and responsive rules

Build phone first, then add columns as the screen widens. Use Tailwind’s default breakpoints.

| Width | Name | Layout |
| --- | --- | --- |
| Under 640 px | Phone | One column. Bottom tab bar (Home, Genie, Cart, Orders, Profile). Cart opens as a full page. Genie cart panel becomes a bottom bar and sheet. |
| 640 to 1023 px | Tablet | Two-column restaurant grid. Bottom tabs stay. Cart opens as a right-hand drawer. |
| 1024 px and up | Desktop | Top bar replaces bottom tabs. Three-column restaurant grid. Cart is a fixed right-hand panel on Home, Menu and Checkout. Genie shows chat left and cart panel right. |
| 1536 px and up | Wide | Content is centred, maximum width 1280 px. Nothing stretches further. |

**Grid and containers**

- Page container: maximum 1280 px, centred, side padding as in the spacing rule.
- Restaurant and dish grids use 16 px gaps. Card width is fluid, never fixed.
- Menu page on desktop: category list on the left (200 px, sticky), dishes in the middle, cart panel on the right (360 px, sticky).
- Genie page on desktop: chat takes the remaining width with a readable line length of at most 720 px, cart panel 360 px on the right.

**Fixed and sticky elements**

| Element | Phone | Desktop |
| --- | --- | --- |
| Top bar | Compact bar with logo, address pill and cart icon, 56 px high | Full bar with search, Genie link, cart icon and profile menu, 64 px high |
| Bottom tabs | 56 px high plus the device safe area, always visible | Hidden |
| Active order bar | 40 px, sits above the bottom tabs | 40 px, sits under the top bar |
| Primary action | Full-width button pinned to the bottom of the screen on Menu (View cart), Cart and Checkout | Inside the cart panel |
| Genie message box | Pinned above the keyboard | Pinned to the bottom of the chat column |

**Rules**

- Tap targets are at least 44 by 44 px.
- No horizontal page scroll at 360 px. Wide content, such as chip rows, scrolls inside its own row with a faded edge.
- Tables in the UI (the bill, the order lines) are lists on a phone, not tables.
- Respect the device safe area at the top and bottom, so nothing hides under a notch or home bar.
- Images and colour blocks keep a fixed aspect ratio (16:9 for restaurant covers, 1:1 for dish thumbnails) so the page does not jump while loading.

## Components

Build each component once and reuse it on every screen. Each row says how it looks and what its states are.

| Component | Look | States |
| --- | --- | --- |
| Primary button | Filled `--brand`, white text, 10 px radius, 44 px high, 16 px / 600 | Hover `--brand-hover`. Disabled: `#F3C5B3` fill with white text and no pointer. Loading: spinner replaces the label, width unchanged. |
| Secondary button | White fill, 1 px `--brand` border, `--brand` text | Same states as primary |
| Text button | No border, `--brand` text, underline on hover | Disabled in `--ink-muted` |
| Restaurant card | 16:9 cover block, name (20 px / 600), cuisines (14 px, muted), a row with rating, price band and ETA, closed badge in the corner | Hover lifts the shadow. Closed: cover is desaturated and the badge reads “Closed now”. |
| Dish row | Left: veg mark, name, variant, spice dots, price, one line of description. Right: 96 px square thumbnail with **ADD** overlapping its bottom edge | In cart: **ADD** becomes a − 1 + stepper. Blocked: row is greyed, **ADD** is replaced by a lock badge and the reason. |
| Veg mark | 16 px square outline with a 8 px dot: green for veg, amber for egg, red-brown for non-veg | Always has a hidden text label (“Veg”, “Egg”, “Non-veg”) |
| Spice dots | Five small dots, filled up to the spice level (0 to 5). Zero shows no dots and the word “Mild”. | Never the only signal: the title attribute reads “Spice 3 of 5”. |
| Stepper | − and + buttons around a count, 36 px high, `--brand` outline | At count 1, − turns into a bin icon. Both buttons are disabled while a change is saving. |
| Chip | Full-round, 36 px high, 14 px text, 1 px `--line` border | Selected: `--brand-tint` fill and `--brand` border and text. Removable chips carry an x. |
| Badge | Caption size, full-round, tinted background with matching text | Kinds: Closed now, Blocked (with reason), Over budget, Fast delivery, Veg only |
| Input | 44 px high, 10 px radius, 1 px `--line`, label above the field | Focus: brand outline. Error: `--error` border and message under the field. |
| Bill summary | Rows of label and amount, a line above the total, the total in 16 px / 700 | An “Estimated” tag until the preview is made |
| Toast | Bottom-centre on phone, bottom-left on desktop. 4 second life. Icon, one line, optional **Undo**. | Success, error and info variants |
| Modal and sheet | Centre modal on desktop, bottom sheet on phone. 16 px radius, shadow, dimmed backdrop, focus trap. | Esc and the backdrop close it, except on the large-order confirmation, where only the two buttons close it |
| Status timeline | Vertical on phone, horizontal on desktop. Filled circles for done steps, a pulsing circle for the current one, a grey circle for the rest. | Cancelled replaces the line with a single red-brown end marker |
| Skeleton | Grey blocks that match the final layout, with a soft shimmer | Shimmer stops when the user prefers reduced motion |
| Empty state | Line illustration, one sentence, one button | — |

**Rules for every component**

- A component never changes size between its states, so the page does not jump.
- Text on `--brand` is always white. Text on a tinted badge uses the matching dark text colour from the token table.
- Only one filled primary button is visible in a single view. **ADD** buttons on dishes and cards use the secondary style, so a long menu does not show many filled buttons.

## Screen layouts

Regions are listed top to bottom on a phone. On desktop, regions marked “right” move to the side panel. The Genie screen has its own section below.

**Landing (S1)**

1. Top bar with logo, **Log in** (text button) and **Sign up** (primary).
2. Hero: display headline “Order food by just asking”, one line of support text, a primary **Get started** button and a secondary **Try Genie** button. A phone-shaped mock chat shows a sample exchange.
3. Three short cards: Ask in your words, Safe for your diet, Track live.
4. For developers: a strip with the MCP URL and a link to **Connect an assistant**.

**Home (S5)**

1. Greeting strip on `--surface-warm`: city, weather line and one suggestion chip such as “Chai and pakoras?”.
2. Search box, full width.
3. Chip row, scrolling sideways: Veg only, Rating 4+, Fast delivery, Open now, then cuisines.
4. Notice line when dishes were hidden: “3 dishes hidden for your allergens”.
5. Restaurant grid of cards.
6. Right (desktop): cart panel. Floating **Ask Genie** button at the bottom-right on every size.

**Restaurant menu (S6)**

1. 16:9 cover block, then name, cuisines, rating, ETA and price band. **Start group order** is a secondary button at the right.
2. Closed banner (when needed) in `--warning` tint.
3. Sticky category tabs.
4. Dish rows grouped by category.
5. Left (desktop): category list. Right (desktop): cart panel. Phone: a pinned **View cart** bar showing item count and total.

**Cart and checkout (S7, S8)**

1. Restaurant name and ETA.
2. Item rows with steppers.
3. Budget bar (only when a budget is set).
4. Bill summary: items, delivery charge, tax, total payable.
5. Delivery address line with a link to the profile.
6. One primary button: **Review order** on the cart, **Place order** on checkout. On checkout, a line above it shows the confirmation countdown.
7. The large-order modal opens over this screen and uses the warning tint for its title bar.

**Order tracking (S10)**

1. Status headline in 24 px, for example “Preparing your order”, with the ETA under it.
2. Status timeline.
3. Restaurant and items, then the bill, read only.
4. **Cancel order** as a text button, shown only while cancelling is allowed. **Order again** is a secondary button.

**Orders (S9) and Profile (S12)**

- Orders: two tabs (Active, Past) over a list of order cards. Each card has a status badge and **Order again**.
- Profile: grouped form sections (Diet, Allergens, Budget, Address). Allergen chips are toggles. The save button is pinned at the bottom on phone.

**Connect an assistant (S13)**

1. A short intro line.
2. MCP URL field with **Copy**.
3. Token area: **Create token**, the one-time token box (monospace, with a warning tint and **Copy**), then the token list.
4. Tabs for Claude, Cursor and MCP Inspector, each with a code block and a **Copy** button. Code blocks use a 14 px monospace font on `--surface-warm`.
5. A `curl` example for `POST /api/eval/token`.

**Group order (S14)**

- Host view: link box with **Copy link**, participant list with item counts, items grouped by person, and a **Place order for everyone** button.
- Guest view: a short join form (name, diet, allergens), then the same menu layout as S6 with the guest’s name shown in the top bar.

## Genie chat design

Genie is a chat beside the shop’s own cart. The chat looks like a messaging app. The cart panel looks the same as the one on the menu page, so the customer sees one cart, however they add to it.

**Message styles**

| Type | Style |
| --- | --- |
| Customer bubble | Right-aligned, `--brand-tint` fill, `--ink` text, 16 px radius with a squared bottom-right corner. Maximum width 80%. |
| Genie bubble | Left-aligned, `--surface-warm` fill, small round Genie mark at the left. Text streams in word by word. |
| Tool-call chips | A row of small chips above the answer. Running: spinner and verb (“Searching restaurants”). Done: tick in `--success`. Failed: cross in `--error`. Tapping a chip opens a small panel with the tool name, the arguments and a summary of the result in monospace. |
| Dish card | 240 px wide, shown in a row that scrolls sideways. Thumbnail, veg mark, name, restaurant, price, spice dots and ETA, with an **Add** secondary button. |
| Clarifying question | A normal Genie bubble. Up to three answer chips sit under it. |
| Preview card | White card with `--line` border and a `--brand` top rule. Lines, delivery charge, tax, total, ETA and address. Two buttons: **Place order** (primary) and **Change** (text button). Only this card carries a primary button in the chat. |
| Order status card | Compact version of the status timeline, updating live |
| Notice line | Centred caption on `--surface-warm`, for example “I left out 2 dishes that contain peanut.” |
| Starter chips | Four chips in the empty chat |

**Message box and voice**

- The box is one row with a 44 px input, a microphone button and a send button. The microphone is an outline icon button. While recording it becomes a filled `--brand` circle with a pulsing ring and a timer.
- The transcript fills the box and stays editable. Nothing is sent until the customer taps send.
- A speaker icon on each Genie reply plays or stops the spoken summary. A **Speak replies** switch lives in the chat header and is off on the first visit.
- While Genie is streaming, the send button is replaced by a square **Stop** button.

**Cart panel in Genie**

- Desktop: a 360 px right-hand panel with the restaurant, lines with steppers, the bill and a **Review order** button. A line changed by Genie flashes `--brand-tint` for one second.
- Phone: a 56 px bar above the message box with item count and total. Tapping it opens a bottom sheet with the same content.

**Wireframe of the desktop Genie screen**

*Diagram: Chat on the left, live cart on the right, one primary button each (Genie screen, desktop · wireframe)*

Twiggy · Address · Search · Genie · Cart · Profile\
Genie · Speak replies · Spicy veg under ₹300, no peanuts · Searched restaurants · Read the menu · Two safe options, both under ₹300 · Dish name · Restaurant · Price, spice, ETA · Add · Dish name · Restaurant · Price, spice, ETA · Add · Preview card, with Place order, appears here · Type or tap the microphone · Mic · Send\
Your cart · Restaurant name, ETA · Item name · − 1 + · Price · Item name · − 1 + · Price · Items · Delivery charge · Tax · Total payable · Budget bar · Review order

On a phone the cart panel collapses to the bottom bar described above, and the message box stays pinned above the keyboard.

## Motion, states and feedback

Motion explains a change. It is never decoration. Keep every animation under 300 ms, except the pulse on the current order status and the shimmer on loading blocks.

| Moment | Motion | Duration |
| --- | --- | --- |
| Add to cart | **ADD** morphs into the stepper. The cart icon count ticks up. | 150 ms |
| Cart line changed by Genie | Line background flashes `--brand-tint` then fades | 1 s |
| Sheet, modal or drawer opens | Fade in the backdrop and slide the panel 16 px | 200 ms |
| Chip selected | Colour change only | 100 ms |
| Genie text streaming | Words appear as they arrive. A caret blinks at the end until done. | live |
| Tool chip finishes | Spinner swaps to a tick | 150 ms |
| Order status changes | The new step fills, the line to it draws, and the headline text cross-fades | 300 ms |
| Current order step | Slow pulse on the circle | 1.6 s loop |
| Loading blocks | Soft shimmer across skeletons | 1.2 s loop |

**Reduced motion.** When the device asks for reduced motion, turn off slides, pulses and shimmer. Keep colour changes and instant swaps. Streaming text still appears as it arrives.

**Feedback rules**

- Every tap gets a visible response within 100 ms: a pressed state, a spinner or a change of text.
- Buttons that call the server show a spinner and stay the same width. They are disabled until the call ends, so a double tap cannot send twice.
- Changes to the cart are applied on screen at once and rolled back with a toast if the server refuses them.
- Success is a quiet toast. A finished order is a full state, not a toast.
- Errors say what failed, whether anything changed, and what to do next. They never show codes or stack traces. A short reference code in 12 px is allowed on server errors.
- Long waits (over 8 seconds) add a “Still working...” line and a **Retry** button.

**Screen states.** Each data screen shows one of four states and never a blank page: loading (skeleton), empty (illustration, sentence, one button), error (message and **Retry**), or content. The App Flow document lists the exact text for each.

## Content and tone

The voice is friendly, short and plain. Sentences are under 15 words. The interface is in English. Genie replies in the style the customer writes in, including Hinglish.

**Writing rules**

- Use verbs on buttons: **Add**, **Review order**, **Place order**. No “Submit” or “OK”.
- Say what happened and what to do next. Never blame the customer.
- Do not use jargon in the interface (no “token”, “MCP” or “tool call”) except on the Connect screen and inside the tool-call chips, where developers expect it.
- Do not use exclamation marks in errors or safety messages.
- Dietary and allergen messages are calm and exact: “Contains peanut”, not “Danger”.

**Formats**

| Item | Format | Example |
| --- | --- | --- |
| Money | Rupee sign, no decimals, Indian digit grouping | ₹249, ₹2,000, ₹1,25,000 |
| Time left | Whole minutes, “min” | 18 min |
| Clock time | 12-hour with am or pm, lower case | 7:45 pm |
| Date | Day then short month, year only when it is not this year | 23 Dec |
| Order number | A hash and the number, shown in 14 px mono | #T-1042 |
| Spice | Dots plus the word Mild when zero | ●●●○○ |
| Rating | One decimal and a star icon | 4.3 |

**Microcopy for key moments**

| Moment | Text |
| --- | --- |
| Dish blocked | “Contains peanut” or “Not veg” |
| Hidden count | “3 dishes hidden for your allergens” |
| Restaurant closed | “Closed now. You can browse but not order.” |
| Cart from another restaurant | “Start a new cart? Your cart from \<name> will be cleared.” |
| Preview made | “Please check your order. Confirm within 10 minutes.” |
| Large order | “Please confirm this large order” |
| Order placed | “Order placed. We will keep you posted.” |
| Cannot cancel | “This order is already on its way and can’t be cancelled.” |
| Model busy | “Genie is busy right now. Please try again in a moment.” |
| Empty cart | “Your cart is empty” |

**Genie voice and Hinglish.** Genie mirrors the customer. If they write “Mujhe kuch meetha chahiye”, Genie answers in the same mixed style, for example “Theek hai, yeh teen meethe options safe hain.” Keep dish names, prices and the bill in English and digits. Starter chips can include one Hinglish example. Spoken summaries are one or two sentences, with no lists and no symbols read aloud (say “rupees”, not the sign).

## Accessibility

The target is WCAG 2.2 level AA. Build these in from the start, because they are cheap early and costly to add later.

| Area | Rule |
| --- | --- |
| Contrast | Body text at least 4.5:1. Large text and icons at least 3:1. The token table already meets this. `--brand` text on white is used only at 16 px / 600 or larger. |
| Colour | Never the only signal. Veg, egg and non-veg marks have a text label. Status steps have words. Blocked dishes have a lock icon and a reason. |
| Keyboard | Every control is reachable with Tab in reading order. Focus is a 2 px `--brand` outline. Modals trap focus and return it on close. Esc closes sheets and menus. |
| Screen readers | Buttons have names (“Add Paneer Tikka to cart”). Icons that act have labels. Decorative images use empty alt text. The cart count is announced when it changes. |
| Chat | The message list is a live region with polite announcements. A new Genie message is announced when it finishes, not word by word. Tool chips have text, not just icons. |
| Forms | Labels are always visible above fields. Errors are linked to their field and announced. Required fields are marked in text. |
| Touch | Tap targets at least 44 by 44 px, with 8 px between them. |
| Zoom and text size | The layout works at 200% zoom and with the device’s larger text. No fixed heights on text containers. |
| Motion | Reduced motion is respected as described above. Nothing flashes more than three times a second. |
| Voice | Voice is an extra. Every voice action has a typed equivalent, and spoken replies always have the full text on screen. |

**Safety content is accessible too.** Allergen and diet reasons appear as plain text next to the dish, not only in a tooltip, so a screen reader and a touch user both get them.

## Implementation notes for the coding agent

**Tokens.** Put every value from the Visual identity section in one place, `app/globals.css`, as CSS variables, and expose them to Tailwind. Map shadcn/ui’s own variables onto them: `--primary` is `--brand`, `--foreground` is `--ink`, `--muted-foreground` is `--ink-muted`, `--border` is `--line`, `--destructive` is `--error`, `--radius` is 10 px. No component may contain a raw hex colour.

**shadcn/ui mapping**

| Need | Use |
| --- | --- |
| Buttons, inputs, labels | `button`, `input`, `label`, `textarea` |
| Restaurant and dish cards, bill, preview card | `card` with custom content |
| Chips and badges | `badge` and a small toggle chip built on `toggle` |
| Modal, large-order confirmation, delete dialogs | `dialog` (centre) and `sheet` (bottom on phone, right on tablet) |
| Tabs on Orders, Connect and Home filters | `tabs` |
| Toasts | `sonner` |
| Profile menu, token row menu | `dropdown-menu` |
| Speak replies, allergen toggles | `switch` and `toggle` |
| Loading blocks | `skeleton` |
| Tool-call detail | `popover` |
| Form handling | `react-hook-form` with the `zod` schemas shared with the server |

**Custom components to build** (names are suggestions): `VegMark`, `SpiceDots`, `DishRow`, `RestaurantCard`, `CoverBlock`, `QuantityStepper`, `BillSummary`, `StatusTimeline`, `ToolChip`, `ChatBubble`, `DishCard`, `PreviewCard`, `CartPanel`, `ActiveOrderBar`, `EmptyState`.

**Rules**

- Icons: `lucide-react` only. Font: Inter through `next/font`.
- Build the shared states (skeleton, empty, error) as components and use them on every data screen.
- Cover colours are produced by one pure function of the restaurant id, so server and browser render the same colour.
- Format money, time and dates through one helper each, so the formats table is applied everywhere.
- Build a small `/dev/components` page that shows every component in every state. It makes visual checks and the final review quick, and it is hidden from the main navigation.
- Do not add a UI library beyond the ones named here without a reason written in the pull request.

## Decisions

These are settled. The coding agent follows them without asking.

- Accent colour: tomato-orange `#D4400C`. It is close in spirit to common food apps but is Twiggy’s own.
- No dark theme in version 1.
- Photos: coloured cover blocks drawn by code, because the dataset has no images. Real photos can be added later.
- Language: the interface is in English only. Genie answers in the customer’s style, including Hinglish.
- Logo: a plain wordmark “Twiggy” in `--brand`, no icon. A custom logo can replace it later.
- Developer area: the Connect screen uses the same look as the rest of the app, with monospace code blocks.
