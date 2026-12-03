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
| **staff**   | Approved team members                       | About LUMEN, Client Messages, Pricing & Payments, Analytics, Profile |
| **admin**   | Configured administrators                   | Everything above **plus** the Admin Panel                           |

- New Google accounts start as **pending**, so a stranger with a Google account can't read your
  prices. An admin approves them in **Admin Panel → Staff & roles**.
  To give every new sign-up instant staff access instead, run once in the SQL Editor:
  `alter table public.profiles alter column role set default 'staff';`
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

### 1. Create the Supabase project and database

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run these files **in order** (paste the contents, then Run):
   1. `supabase/migrations/20261204000000_lumen_schema.sql`: tables, roles, RLS, triggers
   2. `supabase/migrations/20261204000100_lumen_sample_content.sql`: sample content for testing (optional)

   Or with the Supabase CLI: `npx supabase link --project-ref <ref>` then `npx supabase db push`.

### 2. Configure the first administrator

Edit the email in `supabase/bootstrap-admin.sql` and run it in the SQL Editor. It works before or
after that person signs in for the first time. Additional admins can then be promoted from the
Admin Panel.

### 3. Enable Google sign-in

1. **Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID** (Web application).
   - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
2. **Supabase → Authentication → Sign In / Providers → Google**: enable it and paste the Client ID
   and Client Secret.
3. **Supabase → Authentication → URL Configuration**
   - Site URL: your production URL (e.g. `https://staff.lumen.ge`)
   - Redirect URLs: add `http://localhost:5173/auth/callback` and `https://<your-domain>/auth/callback`

### 4. Run locally

```bash
cp .env.example .env      # then fill in your project URL and publishable key
npm install
npm run dev               # http://localhost:5173
```

### 5. Deploy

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

Text fields support simple formatting: leave a blank line between paragraphs, and start lines with
`- ` to make a bullet list. Changes appear for everyone immediately (Supabase Realtime).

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
  pages/          About, Messages, Pricing, Analytics, Profile, Login, …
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
