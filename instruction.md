# Your Steps Right Now (Before Phase 1)

This file only shows what **you** need to do **right now**. As we finish each phase, I will update this file with the simple steps for the next phase.

> **Important:** Never paste passwords, API keys, or secret URLs into chat or git.

---

## Step 1: Check Node.js and pnpm on your Mac

1. Open the **Terminal** app (or the terminal inside your editor).
2. Type this and press Enter:
   ```bash
   node -v
   ```
   - You should see something starting with `v22.` (for example, `v22.14.0`).
   - If you see an older version or "command not found", install Node.js **22 LTS** from [https://nodejs.org](https://nodejs.org), then restart Terminal and run `node -v` again.
3. Next, type this and press Enter:
   ```bash
   pnpm -v
   ```
   - You should see a version number (like `9.x` or `10.x`).
   - If it says "command not found", run:
     ```bash
     corepack enable
     corepack prepare pnpm@latest --activate
     ```
     Then run `pnpm -v` again.

---

## Step 2: Set up one Postgres database (pick A or B)

In Phase 1, I will build the database tables (20 tables) and load the restaurant/dish data into a test database. Pick **whichever option is easier for you**:

### Option A: Neon (easiest — works in your browser, nothing to install)
1. Go to [https://neon.com](https://neon.com) and create a free account (or sign in).
2. Click **Create Project** (name it `twiggy-genie`).
3. Pick the closest region to India that is offered (Mumbai if available, otherwise Singapore).
4. On the project dashboard, click **Connect**.
5. Save these **two** connection strings somewhere safe on your computer (like a private note — do **not** paste them in chat):
   - **Pooled connection string** (has `-pooler` in the link) — turn **Connection pooling** ON to copy this one.
   - **Direct connection string** (does **not** have `-pooler` in the link) — turn **Connection pooling** OFF to copy this one.
6. That's it! Later in Phase 1, I will create a `.env.example` file and tell you exactly where to paste those two links into your private `.env.local` file.

### Option B: Docker on your Mac (only if you already have Docker Desktop)
1. Make sure **Docker Desktop** is open and running.
2. Run this one command in Terminal:
   ```bash
   docker run --name twiggy-pg \
     -e POSTGRES_PASSWORD=postgres \
     -e POSTGRES_DB=twiggy \
     -p 5432:5432 -d postgres:16
   ```
3. Your database link will simply be:
   `postgresql://postgres:postgres@localhost:5432/twiggy`

---

## Step 3: Reply `"go"` with 3 quick answers

When you're ready for me to start **Phase 1**, reply in the chat with:

1. **Which database:** `Neon` or `Docker` (whichever you picked in Step 2).
2. **GitHub repo (optional right now):** If you create an empty **public** repo at [https://github.com/new](https://github.com/new) (no README / `.gitignore` / license), share its URL and I'll know it exists. Note: per `AGENTS.md`, I still won't push to `main` until you approve each phase.
3. **Small doc choices:** `yes` — okay to use:
   - `GET` / `PATCH /api/me/profile` for editing the user profile
   - `DATABASE_URL_DIRECT` for running database migrations
   - `IP_HASH_SALT` for safely hashing IP addresses in rate limits

---

## You do NOT need these yet

I will tell you step-by-step when each one is needed:
- Vercel account & deployment (after Phase 5)
- Gemini API key (Phase 8)
- Sarvam AI voice key (Phase 9)
- Google OAuth login keys (Phase 9, optional)
