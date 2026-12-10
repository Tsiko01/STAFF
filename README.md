# LUMEN — Staff Platform

The internal workspace for the LUMEN team: company information, ready-to-send client messages,
pricing & payment conditions, and an admin panel to manage all of it.

**Stack:** React 19 + TypeScript · Vite · Tailwind CSS v4 · shadcn/ui · Lucide · TanStack Query ·
Supabase (Google OAuth, Postgres, Row Level Security, Realtime)

---

## How access works

| Role        | Who                                         | Can                                                                 |
| ----------- | ------------------------------------------- | ------------------------------------------------------------------- |
| **pending** | Anyone who just signed up with Google       | Nothing yet: sees a "Waiting for approval" screen                   |
| **intern**  | New members on a 7-day trial                | Everything staff can, plus a countdown and a My internship page     |
| **staff**   | Approved team members                       | About LUMEN, Client Messages, Pricing & Payments, Register a client, own Analytics, Profile |
| **admin**   | Configured administrators                   | Everything above **plus** the Admin Panel (client verification, company-wide analytics) |

- New Google accounts start as **pending**, so a stranger with a Google account can't read your
  prices. An admin approves them in **Admin Panel → Staff & roles**.
  To give every new sign-up instant staff access instead, run once in the SQL Editor:
  `alter table public.profiles alter column role set default 'staff';`
- **Interns:** when an admin gives someone the intern role, a 7-day countdown starts automatically
  (set by the database). The intern sees it on every page and records clients under **My
  internship** (the database only accepts clients during the 7 days). Everything else is automated
  by the database function `run_intern_automation()`, which `pg_cron` runs every 15 minutes:
  - every day of the 7-day trial, the intern (never admins) gets a reminder (bell icon + pop-up)
    saying how much time is left, plus where they stand: no client yet, a client waiting for
    approval, or requirement met;
  - when the 7 days are up, the intern is told, and every admin gets a "decision needed" notice.

  **Admin Panel → Interns** shows each intern's countdown, clients, reminders sent and status. After
  the 7 days it offers **Keep in business** (→ staff, only if they brought ≥ 1 client during the 7
  days) or **Remove from business** (→ no access). Both go through `decide_intern()`, which checks
  these rules in the database. In Supabase, the `intern_overview` view shows the same status.
- Permissions are enforced **in the database** (RLS policies, column privileges and a trigger), not
  just by hiding buttons. Users can't change their own role, and there is always at least one admin.
- Only the publishable (anon) key is used in the browser. Never put a `service_role` / secret key in
  a `VITE_` variable.

## Sessions

- Users stay signed in between visits (persistent session with automatic token refresh).
- Every **30 days** the app signs the user out and asks them to confirm their Google account again.
  This is enforced in the app using the original sign-in time from the access token.
- For server-side enforcement as well (recommended, Supabase Pro plan): **Authentication →
  Sessions → Time-box user sessions = `720` hours**.

---

## Setup

Six steps, about 20–30 minutes, all free. Do them in order.

### 1. Create a Supabase project (the database)

1. Go to [supabase.com](https://supabase.com) and sign up (GitHub or Google works).
2. Click **New project**, give it a name (e.g. `lumen`), set a database password (save it
   somewhere), and pick the region **Frankfurt** (closest to Georgia).
3. Wait about 2 minutes while it's created.

### 2. Create the tables

In your Supabase project, open **SQL Editor** in the left menu. Run these files **in this
order**. For each one: open the file, copy everything, paste it into the SQL Editor and click
**Run**. Each should say **"Success"**.

1. `supabase/migrations/20261204000000_lumen_schema.sql`: tables, roles, security rules
2. `supabase/migrations/20261204000100_lumen_sample_content.sql`: sample Georgian content (optional but useful)
3. `supabase/migrations/20261204000200_intern_role.sql`: intern role, 7-day trial and client tracking
4. `supabase/migrations/20261204000300_intern_automation.sql`: notifications, daily reminders,
   expiry notices and the Keep / Remove rules. It enables `pg_cron` and schedules the job
   `lumen-intern-automation`. Check it under **Integrations → Cron** (or run
   `select * from cron.job;`). If pg_cron can't be enabled, reminders are still created whenever an
   intern or admin opens the app.
5. Then the remaining files in the folder, in filename order (`…0400`, `…0500`, `…0600`), and
   `supabase/migrations/20261204000700_client_submissions.sql`: client registration, admin
   verification, notifications and analytics (see "Client submissions & analytics" below).
6. `supabase/migrations/20261204000800_intern_daily_countdown.sql`: the daily "time left" reminder
   for interns.

Or with the Supabase CLI: `npx supabase link --project-ref <ref>` then `npx supabase db push`.

### 3. Make yourself admin

Open `supabase/bootstrap-admin.sql` and put the Gmail address you'll sign in with in place of the
one that's there. Copy the file into the SQL Editor and click **Run**. It works before or after
that person signs in for the first time. More admins can then be added from the Admin Panel.

### 4. Turn on Google sign-in

**a) In Google Cloud** ([console.cloud.google.com](https://console.cloud.google.com)):

1. Create a project.
2. **APIs & Services → OAuth consent screen**: choose **External**, fill in the app name and your email.
3. **Credentials → Create credentials → OAuth client ID → Web application**.
4. Under **Authorized redirect URIs**, add
   `https://<your-project-id>.supabase.co/auth/v1/callback`
   (your project ID is in your Supabase project's URL).
5. Copy the **Client ID** and **Client Secret**.

**b) In Supabase:**

1. **Authentication → Sign In / Providers → Google**: turn it on, paste the Client ID and Client
   Secret, and save.
2. **Authentication → URL Configuration**:
   - Redirect URLs: add `http://localhost:5173/auth/callback`
   - Once the site is online, also set **Site URL** to its address (e.g. `https://staff.lumen.ge`)
     and add `https://<your-domain>/auth/callback` to Redirect URLs.

### 5. Connect the site to Supabase

1. In Supabase, open **Project Settings → API** (or the **Connect** button) and copy the
   **Project URL** and the **publishable / anon key**.
   ⚠️ Never the `service_role` / secret key: it would be visible to anyone who opens the site.
2. In this folder, make a copy of `.env.example` named `.env` and fill it in:

   ```
   VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<paste-the-key-here>
   ```

### 6. Start the site

```bash
npm install
npm run dev               # http://localhost:5173
```

If the dev server was already running, stop it and start it again, because it reads `.env` only on
startup. Open **http://localhost:5173**, click **გაგრძელება Google-ით**, and sign in with the admin
Gmail from step 3. You should land inside with **ადმინ-პანელი** in the sidebar.

**Testing interns:** have someone else sign in with Google, then in **ადმინ-პანელი →
თანამშრომლები და როლები** set their role to **სტაჟიორი**. Their 7-day countdown starts right away.

**If something fails:** "Supabase არ არის დაკავშირებული" on the login page means `.env` is missing
or the dev server wasn't restarted. A Google `redirect_uri_mismatch` error means the redirect URI
in step 4a doesn't exactly match your Supabase project URL.

### 7. Put it online (Deploy)

`npm run build` outputs a static site in `dist/`. Host it anywhere that serves static files and
configure an **SPA fallback** (all routes → `index.html`), e.g. a rewrite on Vercel/Netlify/Cloudflare
Pages. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the host's environment.

---

## Managing content

Everything staff see is loaded from Supabase and editable in **Admin Panel**:

- **Templates**: message templates and their categories (add, edit, rename, delete).
- **Pricing**: packages (price, currency, features, pages, languages, extra services, payment
  conditions, notes, "Most popular" highlight) and the payment options & principles list.
- **Staff & roles**: approve new sign-ups, promote to admin, change back to staff, remove access.
- **Company info**: the About LUMEN page (introduction, mission, values, services).
- **Ads**: switch the PitchUp ad on or off for everyone. When it is on, a PitchUp card with a short
  video sits at the bottom of every page, and a pop-up appears 15 seconds after someone opens the site
  for the first time (once per browser). Needs `supabase/migrations/20261211000000_site_ads.sql`
  (run it in the SQL Editor once); until then the ad simply stays on.

Text fields support simple formatting: leave a blank line between paragraphs, and start lines with
`- ` to make a bullet list. Changes appear for everyone immediately (Supabase Realtime).

## Client submissions & analytics

- **Register a client** (`/clients`, staff and interns): name, phone, service, referral date, notes.
  Every submission is stored as **pending** and does **not** count toward anyone's results yet.
  The person can withdraw it while it's still pending.
- **Admin Panel → Client verification** (`/admin/verification`): every submission with filters
  (status, employee, submission date, search). **Approve** credits the client to the employee;
  **Reject** takes an optional reason that the employee sees. Admins get a bell notification for
  each new submission; the employee is notified of the decision.
- **Analytics** (`/analytics`): each staff member / intern sees only their own numbers: approved,
  pending, rejected, today / this week / this month, approval rate, a daily / weekly / monthly
  chart and recent submissions. Admins get the company-wide view at **Admin Panel → Analytics**:
  totals, the company chart, a leaderboard and a per-person profile (`/admin/analytics/<id>`).
- **Interns:** the 7-day trial counts *approved* submissions as clients (plus clients logged the
  old way). The daily countdown reminder tells them when a client is still waiting for approval.

How it's enforced (all in the database, migration `…0700`):

- `client_submissions` has no `UPDATE` privilege for API users. The only way to change a status
  is `review_client_submission()`, which checks the caller is an admin, locks the row, and only
  accepts a submission that is still pending, so it can't be approved twice, even by two admins
  at the same moment. A trigger also freezes a submission's status once it's reviewed, for
  everyone. Admins can't review their own submissions (and admins can't submit).
- A client's phone number can be **approved for only one person**; the verification page flags
  duplicates before you approve.
- Statistics are computed by the database from the submissions themselves (view
  `employee_performance`, function `client_submission_series()`); nothing is stored as a counter
  or sent from the browser. RLS means staff and interns only ever receive their own rows.
- Days, weeks (Monday start) and months follow Georgian time (Asia/Tbilisi). "Brought in today /
  this week / this month" counts approved clients by their **referral date**.

## Project structure

```
src/
  components/
    admin/        shared admin pieces (cards, row actions)
    auth/         route guards (staff / admin)
    brand/        LUMEN logo & mark
    common/       page header, empty/error states, confirm dialog, copy button, rich text…
    layout/       sidebar, app shell, avatar
    ui/           shadcn/ui components
  hooks/          realtime sync, mobile detection
  lib/            Supabase client, data hooks (TanStack Query), session & formatting helpers
  pages/          About, Messages, Pricing, Analytics, Register a client, Profile, Login, …
    admin/        Admin Panel sections (lazy-loaded, admins only)
  providers/      auth provider (session, profile, role)
  types/          database types
supabase/
  migrations/     schema + RLS, sample content
  bootstrap-admin.sql
```

## Scripts

| Command           | What it does                   |
| ----------------- | ------------------------------ |
| `npm run dev`     | Start the dev server           |
| `npm run build`   | Type-check and build to `dist/` |
| `npm run preview` | Preview the production build   |
| `npm run lint`    | Lint with oxlint               |
