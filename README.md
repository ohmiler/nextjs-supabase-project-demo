# Login / Register (Next.js + Supabase)

Secure authentication with Next.js App Router, `@supabase/ssr`, cookie sessions, middleware route protection, and a `profiles` table with RLS.

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Supabase project**

   - Create a project at [supabase.com](https://supabase.com).
   - Copy **Project URL** and **anon public** key from Settings → API.

3. **Environment**

   ```bash
   cp .env.example .env.local
   ```

   Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Never put the service role key in client env vars.

4. **Database**

   Run `supabase/migrations/001_profiles.sql` in the Supabase SQL Editor (creates `profiles` with `id`, grants, RLS policies, and signup trigger). If you previously used a `user_id` column, run `002_profiles_legacy_user_id.sql` instead of dropping the table.

   If the app shows **permission denied for table profiles**, run `supabase/migrations/003_profiles_grants.sql` in the SQL Editor.

5. **Auth redirect URL**

   In Supabase → Authentication → URL Configuration, add:

   - Site URL: `http://localhost:3000`
   - Redirect URLs (add **both**):
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/reset-password` (fallback if the email link lands here with `?code=`)
     - Or use wildcard: `http://localhost:3000/**`

   `redirectTo` must match the allow list **exactly** — do not put `?next=` on the callback URL. Password reset stores `/reset-password` in a short-lived cookie instead.

   `/auth/callback` is a **client page** that exchanges the email link `code` in the browser (PKCE verifier lives there). Open reset/confirm links in the **same browser** you used to request them.

6. **Sign-up / email settings** (if register shows “email is invalid” for real addresses)

   - Authentication → Providers → **Email**: enabled, **Confirm email** off for local dev (or configure **custom SMTP** if confirm is on).
   - Authentication → Settings: **Allow new users to sign up** enabled.
   - Do not use test domains (`@example.com`) — Supabase blocks them (`email_address_invalid`).
   - **`over_email_send_rate_limit`**: too many sign-up/confirmation emails in a short time. Wait ~1 hour (or use another email), try **Sign in** if the account already exists, or disable **Confirm email** during development to stop sending mail on every register attempt.

7. **Email confirmation** (optional)

   If **Confirm email** is enabled, the register form shows “Check your email” instead of redirecting to `/dashboard` until the user confirms.

## Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Product requirements

See [docs/PRD.md](docs/PRD.md) for goals, user stories, acceptance criteria, and roadmap.

## Manual testing

See [docs/MANUAL_TEST_CHECKLIST.md](docs/MANUAL_TEST_CHECKLIST.md) for register, login, middleware, logout, RLS, and cross-user isolation checks.

## Production deploy

- **Vercel (step-by-step):** [docs/VERCEL_DEPLOY.md](docs/VERCEL_DEPLOY.md)
- **Full checklist:** [docs/PRODUCTION_DEPLOY_CHECKLIST.md](docs/PRODUCTION_DEPLOY_CHECKLIST.md)

## Routes

| Path | Access |
|------|--------|
| `/` | Public |
| `/login`, `/register`, `/forgot-password` | Public (redirects when signed in) |
| `/reset-password` | Public (requires session from email reset link) |
| `/dashboard`, `/profile` | Protected (middleware + server `getUser()`) |
| `/auth/callback` | Email confirm / password reset code exchange |

## Security notes

- Sessions live in HTTP cookies via `@supabase/ssr` (not `localStorage`).
- Only the anon key is used in the browser bundle.
- Middleware refreshes the session and guards `/dashboard` and `/profile`.
- User-facing auth errors are generic; details are logged server-side.
- `profiles` uses RLS: `auth.uid() = id`.
