# Supabase Auth Login/Register Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a cookie-based, server-first login/register flow with protected `/dashboard` and `/profile`, a `profiles` table secured by RLS, and no client exposure of privileged secrets.

**Architecture:** `@supabase/ssr` owns session cookies across middleware, Server Components, Server Actions, and Route Handlers. Middleware refreshes the session and blocks unauthenticated access to protected paths. Server Actions perform auth mutations with server-side validation and generic errors. A `profiles` row is created per user via a database trigger; app code reads/writes profiles only through the anon-key server client under RLS.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind CSS 4, `@supabase/ssr` ^0.10, `@supabase/supabase-js` ^2.107

---

## Part 0: Security decisions (read before coding)

| Decision | Threat / risk | Mitigation | Trade-off |
|----------|---------------|------------|-----------|
| **Cookie sessions via `@supabase/ssr`** | `localStorage` tokens are stealable via XSS | HttpOnly-style cookie flow managed by SSR helpers; tokens not in JS-accessible storage | Slightly more setup (middleware + cookie adapters) |
| **Separate browser vs server clients** | Wrong client in wrong runtime leaks patterns or skips cookie sync | `createBrowserClient` only in Client Components; `createServerClient` in RSC/actions/middleware with `cookies()` | Two small factory files to maintain |
| **Anon key only in browser** | Service role bypasses RLS | Client bundle uses `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` only; `SUPABASE_SERVICE_ROLE_KEY` never prefixed with `NEXT_PUBLIC_` and never imported in `client.ts` or `"use client"` files | Admin scripts need a separate server-only path (out of scope) |
| **Middleware on `/dashboard`, `/profile`** | Direct URL access without session | Refresh session cookies on each matched request; redirect to `/login?next=...` if no user | Middleware runs on edge; keep logic minimal (no DB business rules) |
| **Server-side session checks in protected pages** | Middleware bypass bugs, stale assumptions | Protected RSC call `getUser()` (not only `getSession()`) and `redirect()` if missing | Extra round-trip per page load (acceptable for auth pages) |
| **Server Actions for sign-in/up/out** | Client-only auth calls don’t set cookies correctly on server | Mutations run in Server Actions with server Supabase client so Set-Cookie flows through SSR helpers | Forms need `action` or progressive enhancement |
| **`getUser()` over trusting session JSON alone** | Forged or stale session payload | Supabase validates JWT with Auth server on `getUser()` | Slightly more latency than reading session cache |
| **Server-side input validation** | Invalid data, user enumeration hints | Zod or manual checks for email/password before `signInWithPassword` / `signUp` | Duplicate light client validation for UX only |
| **Generic user-facing errors** | Information disclosure (user exists, rate limits) | Map Supabase errors to “Invalid email or password”, “Could not create account”; log `error.message` server-side only | Harder to debug for end users |
| **RLS on `profiles`** | IDOR — read/edit other users’ rows | Policies: `auth.uid() = user_id` for SELECT/INSERT/UPDATE; enable RLS | Must test policies in Supabase SQL editor |
| **`user_id` FK to `auth.users`** | Orphan or cross-user rows | `user_id uuid primary key references auth.users(id) on delete cascade` | 1:1 profile per user |
| **Profile row via DB trigger** | Client fails to insert profile after signup | `on_auth_user_created` trigger inserts profile; RLS still applies for updates | Trigger runs with `security definer` — keep function minimal |
| **Auth callback route** | OAuth/magic-link PKCE needs code exchange | `app/auth/callback/route.ts` exchanges code and sets cookies | Required if email confirmation or OAuth added later |
| **`.env.local` in `.gitignore`** | Secret leak in repo | Only document `.env.example` with placeholder names | Developers must copy manually |

**Out of scope (YAGNI):** OAuth providers, MFA, service-role admin API, rate-limit middleware (rely on Supabase Auth limits), automated E2E tests (manual test plan below).

---

## Part 1: File map

| Path | Responsibility |
|------|----------------|
| `.env.example` | Document required env vars (no secrets) |
| `supabase/migrations/001_profiles.sql` | `profiles` table, RLS, trigger |
| `lib/supabase/server.ts` | `createServerClient` + `cookies()` |
| `lib/supabase/client.ts` | `createBrowserClient` (anon only) |
| `lib/supabase/middleware.ts` | Session refresh helper for middleware |
| `lib/auth/errors.ts` | Map Supabase/auth errors → safe messages |
| `lib/auth/validation.ts` | Email/password validation schemas |
| `middleware.ts` | Matcher + redirect unauthenticated users |
| `app/auth/callback/route.ts` | OAuth/email PKCE callback |
| `app/(auth)/login/page.tsx` | Login UI |
| `app/(auth)/register/page.tsx` | Register UI |
| `app/(auth)/_components/auth-form.tsx` | Shared form UI (client optional) |
| `app/actions/auth.ts` | `login`, `register`, `signOut` Server Actions |
| `app/(protected)/dashboard/page.tsx` | Protected dashboard RSC |
| `app/(protected)/profile/page.tsx` | Protected profile RSC + edit |
| `app/actions/profile.ts` | Update profile Server Action |
| `app/page.tsx` | Marketing/home with links |
| `app/layout.tsx` | Nav with auth-aware links (server) |

Route groups `(auth)` and `(protected)` do not affect URLs.

---

## Part 2: Environment setup

### Task 1: Environment variables

**Files:**
- Create: `.env.example`
- Modify: `.gitignore` (ensure `.env*` except `.env.example` if needed)

- [ ] **Step 1:** Create `.env.example`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

- [ ] **Step 2:** User creates `.env.local` from example in Supabase Dashboard → Settings → API (anon key only).

- [ ] **Step 3:** Confirm no `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable.

**Verify:** `grep -r SERVICE_ROLE .` returns nothing in `app/`, `lib/`, or client components.

---

## Part 3: Database — profiles + RLS

### Task 2: SQL migration

**Files:**
- Create: `supabase/migrations/001_profiles.sql`

- [ ] **Step 1:** Add migration file:

```sql
-- profiles: one row per auth user
create table public.profiles (
  user_id uuid not null primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = user_id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = user_id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Auto-create profile on signup (runs as definer; minimal columns only)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

- [ ] **Step 2:** Run in Supabase SQL Editor (or `supabase db push` if CLI linked).

- [ ] **Step 3:** In Supabase Auth settings, decide email confirmation on/off; document choice in README. If **on**, users must confirm before `getUser()` succeeds — adjust login error copy accordingly.

**Verify:** New test user in Dashboard → Authentication shows matching row in `profiles` with same `user_id`.

---

## Part 4: Supabase clients

### Task 3: Server client

**Files:**
- Create: `lib/supabase/server.ts`

- [ ] **Step 1:**

```typescript
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from Server Component; middleware will refresh session.
          }
        },
      },
    }
  );
}
```

### Task 4: Browser client

**Files:**
- Create: `lib/supabase/client.ts`

- [ ] **Step 1:**

```typescript
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

### Task 5: Middleware session helper

**Files:**
- Create: `lib/supabase/middleware.ts`

- [ ] **Step 1:**

```typescript
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabaseResponse, user };
}
```

---

## Part 5: Middleware route protection

### Task 6: Root middleware

**Files:**
- Create: `middleware.ts`

- [ ] **Step 1:**

```typescript
import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PROTECTED_PREFIXES = ["/dashboard", "/profile"];

export async function middleware(request: NextRequest) {
  const { supabaseResponse, user } = await updateSession(request);
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && (pathname === "/login" || pathname === "/register")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
```

**Verify:** Logged-out visit to `/dashboard` → redirect to `/login?next=/dashboard`. Logged-in visit to `/login` → `/dashboard`.

---

## Part 6: Auth utilities

### Task 7: Validation + safe errors

**Files:**
- Create: `lib/auth/validation.ts`
- Create: `lib/auth/errors.ts`

- [ ] **Step 1:** `validation.ts` — export functions:

```typescript
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: unknown): string | null {
  if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    return "Enter a valid email address.";
  }
  return null;
}

export function validatePassword(password: unknown): string | null {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  return null;
}
```

- [ ] **Step 2:** `errors.ts`:

```typescript
export function toAuthUserMessage(error: { message?: string } | null): string {
  if (!error?.message) return "Something went wrong. Please try again.";
  const m = error.message.toLowerCase();
  if (m.includes("invalid login credentials")) {
    return "Invalid email or password.";
  }
  if (m.includes("user already registered")) {
    return "An account with this email already exists.";
  }
  if (m.includes("password")) {
    return "Password does not meet requirements.";
  }
  return "Something went wrong. Please try again.";
}
```

---

## Part 7: Server Actions — login, register, sign out

### Task 8: Auth actions

**Files:**
- Create: `app/actions/auth.ts`

- [ ] **Step 1:**

```typescript
"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toAuthUserMessage } from "@/lib/auth/errors";
import { validateEmail, validatePassword } from "@/lib/auth/validation";

export type AuthActionState = {
  error?: string;
};

export async function login(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = formData.get("email");
  const password = formData.get("password");
  const next = formData.get("next");

  const emailError = validateEmail(email);
  if (emailError) return { error: emailError };
  const passwordError = validatePassword(password);
  if (passwordError) return { error: passwordError };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(email).trim(),
    password: String(password),
  });

  if (error) {
    console.error("[auth.login]", error.message);
    return { error: toAuthUserMessage(error) };
  }

  const nextPath =
    typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
      ? next
      : "/dashboard";
  redirect(nextPath);
}

export async function register(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = formData.get("email");
  const password = formData.get("password");
  const fullName = formData.get("fullName");

  const emailError = validateEmail(email);
  if (emailError) return { error: emailError };
  const passwordError = validatePassword(password);
  if (passwordError) return { error: passwordError };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: String(email).trim(),
    password: String(password),
    options: {
      data: {
        full_name:
          typeof fullName === "string" ? fullName.trim() : undefined,
      },
    },
  });

  if (error) {
    console.error("[auth.register]", error.message);
    return { error: toAuthUserMessage(error) };
  }

  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
```

**Note:** If email confirmation is enabled, change post-register flow to a “Check your email” page instead of `redirect("/dashboard")`.

---

## Part 8: Auth callback route

### Task 9: PKCE callback

**Files:**
- Create: `app/auth/callback/route.ts`

- [ ] **Step 1:**

```typescript
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    console.error("[auth.callback]", error.message);
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback`);
}
```

Configure Supabase redirect URL: `http://localhost:3000/auth/callback` (and production URL).

---

## Part 9: UI pages

### Task 10: Shared auth form (client)

**Files:**
- Create: `app/(auth)/_components/auth-form.tsx`

- [ ] **Step 1:** Client component using `useActionState` from React 19 wired to `login` or `register` passed as prop; fields: email, password, optional fullName; display `state.error`; Tailwind styles consistent with `app/page.tsx`.

### Task 11: Login page

**Files:**
- Create: `app/(auth)/login/page.tsx`

- [ ] **Step 1:** Server Component reads `searchParams` for `next` and `error`; hidden input `next`; link to `/register`.

### Task 12: Register page

**Files:**
- Create: `app/(auth)/register/page.tsx`

- [ ] **Step 1:** Same pattern with `register` action and link to `/login`.

### Task 13: Home + layout nav

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/layout.tsx` (or small `app/_components/nav.tsx`)

- [ ] **Step 1:** Server nav: `createClient()` + `getUser()` — show Dashboard/Profile + Sign out, or Login/Register.

---

## Part 10: Protected pages (server session checks)

### Task 14: Dashboard

**Files:**
- Create: `app/(protected)/dashboard/page.tsx`

- [ ] **Step 1:**

```typescript
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="mt-2 text-neutral-600">Signed in as {user.email}</p>
    </main>
  );
}
```

### Task 15: Profile page + update action

**Files:**
- Create: `app/(protected)/profile/page.tsx`
- Create: `app/actions/profile.ts`

- [ ] **Step 1:** `profile/page.tsx` — `getUser()` + redirect; fetch `profiles` row with `.from("profiles").select("full_name, email").eq("user_id", user.id).single()`; handle `PGRST116` gracefully.

- [ ] **Step 2:** `profile.ts` action — validate `full_name` length; `update` where `user_id` matches `user.id` from `getUser()`; generic error on failure; `revalidatePath("/profile")`.

**Verify:** User A cannot read/update user B’s profile (test via Supabase client with another session or SQL policy test).

---

## Part 11: TypeScript paths

### Task 16: `@/` alias

**Files:**
- Modify: `tsconfig.json` if `@/*` not present

- [ ] **Step 1:** Ensure `"paths": { "@/*": ["./*"] }` in `compilerOptions`.

---

## Part 12: Manual test plan

- [ ] Register new user → row in `profiles` with matching `user_id`
- [ ] Login wrong password → generic error, no stack trace in UI
- [ ] `/dashboard` when logged out → `/login?next=/dashboard`
- [ ] After login with `next` param → lands on intended path
- [ ] Profile update persists and is visible only to owner
- [ ] Sign out → protected routes redirect to login
- [ ] Build: `npm run build` passes
- [ ] Lint: `npm run lint` passes

---

## Spec coverage self-review

| Requirement | Task(s) |
|-------------|---------|
| `@supabase/ssr` | Tasks 3–5, 8–9 |
| Cookie sessions | Tasks 3–6, 8–9 |
| Browser + server clients | Tasks 3–4 |
| Middleware `/dashboard`, `/profile` | Task 6 |
| login, register, dashboard, profile pages | Tasks 11–12, 14–15 |
| Server-side session checks | Tasks 14–15, layout nav |
| Error handling | Tasks 7–8, 15 |
| No service role on client | Part 0, Task 1 |
| SQL profiles + RLS | Task 2 |
| Security explained before implementation | Part 0 |

---

## Execution handoff

Plan saved to `docs/superpowers/plans/2026-06-03-supabase-auth-login-register.md`.

**1. Subagent-Driven (recommended)** — one task per subagent with review between tasks.

**2. Inline Execution** — implement sequentially in this session with checkpoints after Tasks 6, 8, and 15.
