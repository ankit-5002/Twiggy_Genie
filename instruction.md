# Your Steps Right Now (Finish Phase 1 Database Check)

All Phase 1 code is built and passing locally (`typecheck`, `lint`, `test`, and `build`).
To finish the **two live database checks** (`pnpm db:migrate` and `pnpm db:seed` twice), follow these simple steps to connect your **Neon** database.

> **Important:** Never paste your database URLs or secrets in chat or commit `.env.local` to git. `.env.local` is already ignored by git.

---

## Step 1: Create your `.env.local` file

In your terminal (inside `/Users/asur/Desktop/twiggy-genie`), copy the example file:

```bash
cp .env.example .env.local
```

## Step 2: Generate a random secret for `BETTER_AUTH_SECRET`

Run this command and copy the random text it prints:

```bash
openssl rand -base64 32
```

## Step 3: Copy your 2 Neon connection strings

1. Open [https://console.neon.tech](https://console.neon.tech) and open your project (`twiggy-genie`).
2. Click the **Connect** button.
3. Copy the **Pooled** connection string (toggle **Connection pooling** ON — the link contains `-pooler`).
4. Copy the **Direct** connection string (toggle **Connection pooling** OFF — no `-pooler`).

## Step 4: Paste them into `.env.local`

Open `.env.local` in your editor and fill in these lines (leave the rest blank for now):

```text
DATABASE_URL=<paste your Neon POOLED link here>
DATABASE_URL_DIRECT=<paste your Neon DIRECT link here>
APP_URL=http://localhost:3000
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=<paste the random text from Step 2>
```

Save the file.

## Step 5: Tell me `"env ready"`

Reply **`"env ready"`** in chat (without pasting any links or secrets). I will run:
- `pnpm db:migrate` (creates all 20 tables in Neon)
- `pnpm db:seed` **twice** (loads 120 restaurants & 3,000 dishes and checks everything matches)
- Update the Phase 1 report with the real output, then wait for your `"approved"`.

---

## You do NOT need these yet

- Vercel deployment (we'll do that after Phase 5)
- Gemini API key (Phase 8)
- Sarvam AI voice key (Phase 9)
- Google OAuth login keys (Phase 9, optional)
