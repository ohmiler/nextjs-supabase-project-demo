# PRD — Next.js Supabase Auth Demo


| Field            | Value                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| **Product name** | Next.js Supabase Auth Demo                                                                      |
| **Repository**   | [ohmiler/nextjs-supabase-project-demo](https://github.com/ohmiler/nextjs-supabase-project-demo) |
| **Version**      | 1.0 (MVP shipped)                                                                               |
| **Last updated** | 2026-06-03                                                                                      |
| **Status**       | Implemented — maintenance & production hardening                                                |


---

## 1. Executive summary

เว็บแอปสาธิตระบบ **สมัครสมาชิก / เข้าสู่ระบบ / จัดการโปรไฟล์** ที่ปลอดภัย สร้างด้วย **Next.js App Router**, **Supabase Auth**, และ **Row Level Security (RLS)** บนตาราง `profiles`

ผลิตภัณฑ์นี้เหมาะสำหรับ:

- โปรเจกต์อ้างอิง (reference implementation) สำหรับทีม dev
- Demo ต่อยอดบน Vercel + Supabase
- ฐานสำหรับแอป SaaS ที่ต้องการ auth แบบ cookie + RLS ก่อนเพิ่มฟีเจอร์ธุรกิจ

---

## 2. Problem statement

นักพัฒนาที่ใช้ Supabase กับ Next.js มักเจอปัญหา:

- Session เก็บผิดที่ (เช่น `localStorage`) ทำให้เสี่ยง XSS
- Route ส่วนตัวไม่ถูกป้องกันสม่ำเสมอ (แค่ซ่อน UI)
- ข้อมูลผู้ใช้ใน Postgres ไม่มี RLS → อ่าน/แก้ข้าม user ได้
- PKCE / email redirect ตั้งค่าผิด → reset password หรือ confirm email ล้มเหลว

**เป้าหมายของโปรเจกต์นี้:** แสดง pattern ที่ถูกต้อง end-to-end พร้อมเอกสาร deploy และทดสอบ

---

## 3. Goals & success metrics

### 3.1 Goals (v1)


| #   | Goal                                                           |
| --- | -------------------------------------------------------------- |
| G1  | ผู้ใช้สมัครและเข้าสู่ระบบด้วย email/password ได้               |
| G2  | Session อยู่ใน HTTP cookies ผ่าน `@supabase/ssr`               |
| G3  | `/dashboard` และ `/profile` เข้าได้เฉพาะเมื่อ authenticated    |
| G4  | ผู้ใช้แก้ `full_name` ใน profile ได้เฉพาะแถวของตัวเอง (RLS)    |
| G5  | ลืมรหัสผ่าน → reset ผ่านอีเมลได้ (เมื่อ SMTP/redirect ตั้งถูก) |
| G6  | Deploy บน Vercel ได้ด้วย env ขั้นต่ำ 2 ตัว                     |


### 3.2 Success metrics


| Metric                                      | Target (v1)                 |
| ------------------------------------------- | --------------------------- |
| Auth flow completion (register → dashboard) | ≥ 95% ใน manual test        |
| Cross-user data leak (A reads B profile)    | 0 incidents (RLS + test §9) |
| Sensitive errors ใน UI                      | 0 raw Supabase messages     |
| Production build                            | `npm run build` ผ่าน        |


---

## 4. Non-goals (out of scope v1)

- OAuth (Google, GitHub)
- MFA / passkeys
- Admin panel / `service_role` ใน client
- อัปโหลด `avatar_url` (มีคอลัมน์ แต่ยังไม่มี UI)
- Billing, teams, roles หลายระดับ
- Automated E2E ใน CI (มีแค่ manual checklist)
- i18n / หลายภาษา

---

## 5. Target users


| Persona             | Need                                          |
| ------------------- | --------------------------------------------- |
| **Developer**       | คัดลอก pattern auth + RLS ไปใช้ในโปรเจกต์จริง |
| **Reviewer / PM**   | ทดสอบ flow สมัคร–login–profile บน staging     |
| **End user (demo)** | สร้างบัญชีทดลอง ดู dashboard และแก้ชื่อ       |


---

## 6. User stories & acceptance criteria

### 6.1 Registration

**As a** visitor  
**I want to** create an account with email and password  
**So that** I can access protected areas


| ID  | Acceptance criteria                                                                |
| --- | ---------------------------------------------------------------------------------- |
| R1  | ฟอร์มมี email, password, confirm password                                          |
| R2  | Validate: email ต้องมี, password ≥ 8 ตัว, confirm ตรงกับ password                  |
| R3  | เรียก `supabase.auth.signUp()` จาก client; ข้อความ error ไม่เปิดเผยรายละเอียดภายใน |
| R4  | หลังสำเร็จ (confirm ปิด): ไป `/dashboard`; confirm เปิด: แสดง “Check your email”   |
| R5  | Trigger DB สร้างแถว `profiles` ให้ user ใหม่                                       |


### 6.2 Login

**As a** registered user  
**I want to** sign in  
**So that** I reach my dashboard


| ID  | Acceptance criteria                                                           |
| --- | ----------------------------------------------------------------------------- |
| L1  | Validate email/password ก่อน submit                                           |
| L2  | `signInWithPassword()`; login fail แสดง “Invalid email or password.” เท่านั้น |
| L3  | สำเร็จ → `/dashboard`; มี loading state                                       |
| L4  | ลิงก์ไป `/register` และ `/forgot-password`                                    |


### 6.3 Logout

**As a** signed-in user  
**I want to** log out  
**So that** session ถูกล้าง


| ID  | Acceptance criteria                                           |
| --- | ------------------------------------------------------------- |
| O1  | `LogoutButton` (client) เรียก `signOut()` → redirect `/login` |
| O2  | ใช้ component เดียวกันใน Nav และ Dashboard                    |


### 6.4 Protected routes

**As the** system  
**I want to** block unauthenticated access  
**So that** private pages are not exposed


| ID  | Acceptance criteria                                                                                      |
| --- | -------------------------------------------------------------------------------------------------------- |
| P1  | Middleware refresh session + `getUser()`; ไม่มี user → redirect `/login` สำหรับ `/dashboard`, `/profile` |
| P2  | Server Components บนหน้า protected เรียก `getUser()` ซ้ำ (defense in depth)                              |
| P3  | User ที่ login แล้วเข้า `/login`, `/register`, `/forgot-password` → redirect `/dashboard`                |


### 6.5 Profile

**As a** signed-in user  
**I want to** view and update my display name  
**So that** my profile reflects who I am


| ID  | Acceptance criteria                                  |
| --- | ---------------------------------------------------- |
| PR1 | โหลด profile ด้วย server client; แสดง email จาก Auth |
| PR2 | แก้ได้เฉพาะ `full_name` (Server Action + upsert)     |
| PR3 | RLS: `auth.uid() = id`; GRANT ให้ `authenticated`    |
| PR4 | Error โหลด/บันทึกไม่ leak ข้อความ DB ดิบ             |


### 6.6 Password reset

**As a** user who forgot password  
**I want to** reset via email  
**So that** I can sign in again


| ID  | Acceptance criteria                                                                           |
| --- | --------------------------------------------------------------------------------------------- |
| F1  | `/forgot-password` ส่ง reset email; ข้อความสำเร็จแบบเดียวกันเสมอ (no enumeration)             |
| F2  | `redirectTo` = `/auth/callback` (ไม่มี query ใน allow list); เก็บ `/reset-password` ใน cookie |
| F3  | `/auth/callback` แลก `code` ใน **browser** (PKCE)                                             |
| F4  | `/reset-password` ตั้งรหัสใหม่ → `/dashboard`                                                 |
| F5  | เปิดลิงก์ใน browser เดียวกับที่ขอ reset (documented)                                          |


---

## 7. Functional requirements summary


| Area          | Requirement                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| Auth provider | Supabase Auth (email/password)                                                                                |
| Session       | Cookies via `@supabase/ssr`                                                                                   |
| Clients       | `browser.ts`, `server.ts`, `middleware.ts` helper                                                             |
| Pages         | `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`, `/profile`, `/auth/callback` |
| Data          | Table `profiles` + RLS + signup trigger                                                                       |
| Errors        | Generic UI; `console.error` ฝั่ง dev/server                                                                   |


---

## 8. Non-functional requirements

### 8.1 Security


| Requirement               | Implementation                             |
| ------------------------- | ------------------------------------------ |
| No service role on client | เฉพาฎ `NEXT_PUBLIC_`* anon key             |
| RLS on user data          | `profiles` policies with `auth.uid() = id` |
| Route protection          | Middleware + RSC `getUser()`               |
| Input validation          | `lib/auth/validation.ts`                   |
| Auth error mapping        | `lib/auth/errors.ts`                       |


### 8.2 Performance


| Requirement | Target                                         |
| ----------- | ---------------------------------------------- |
| First load  | Standard Next.js / Vercel edge (no custom SLA) |
| Auth API    | ขึ้นกับ Supabase region                        |


### 8.3 Compatibility


| Item     | Version                        |
| -------- | ------------------------------ |
| Next.js  | 16.x                           |
| React    | 19.x                           |
| Node     | 20+ (Vercel default)           |
| Browsers | Chrome, Firefox, Safari ล่าสุด |


---

## 9. Technical architecture

```mermaid
flowchart TB
  subgraph client [Browser]
    Pages[Auth & Profile Client Forms]
    BrowserClient[lib/supabase/browser.ts]
  end
  subgraph next [Next.js]
    MW[middleware.ts]
    RSC[Server Components]
    SA[Server Actions - profile]
    CB["/auth/callback page - PKCE exchange"]
  end
  subgraph supabase [Supabase]
    Auth[Auth API]
    DB[(profiles + RLS)]
  end
  Pages --> BrowserClient
  BrowserClient --> Auth
  MW --> Auth
  RSC --> ServerClient[lib/supabase/server.ts]
  ServerClient --> Auth
  ServerClient --> DB
  SA --> ServerClient
  CB --> BrowserClient
  Auth -->|cookies| MW
```



---

## 10. Data model

### 10.1 `public.profiles`


| Column       | Type                             | Notes                |
| ------------ | -------------------------------- | -------------------- |
| `id`         | `uuid` PK, FK → `auth.users(id)` | Same as auth user id |
| `full_name`  | `text`                           | User-editable        |
| `avatar_url` | `text`                           | Reserved v2          |
| `created_at` | `timestamptz`                    | Default `now()`      |
| `updated_at` | `timestamptz`                    | Updated on save      |


### 10.2 RLS policies

- **SELECT** / **INSERT** / **UPDATE**: `auth.uid() = id`
- **DELETE**: denied (default)

### 10.3 Trigger

`on_auth_user_created` → insert profile row on new `auth.users` row

---

## 11. Environment & dependencies


| Variable                        | Required | Exposure |
| ------------------------------- | -------- | -------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Yes      | Public   |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes      | Public   |


**External services:** Supabase (Auth + Postgres), Vercel (hosting), SMTP provider (production email)

---

## 12. UX / UI requirements

- **Styling:** Tailwind CSS 4, โทน zinc/neutral
- **Layout:** Nav แสดงลิงก์ตามสถานะ login
- **Accessibility:** ปุ่ม logout มี `aria-busy`, `aria-label`; ข้อความ error ใช้ `role="alert"`
- **Responsive:** ฟอร์มกลางหน้าจอ `max-w-md` (mobile-first)

---

## 13. Release & operations


| Artifact          | Location                              |
| ----------------- | ------------------------------------- |
| Local setup       | `README.md`                           |
| Manual QA         | `docs/MANUAL_TEST_CHECKLIST.md`       |
| Production deploy | `docs/PRODUCTION_DEPLOY_CHECKLIST.md` |
| Vercel            | `docs/VERCEL_DEPLOY.md`               |
| SQL migrations    | `supabase/migrations/`                |


### 13.1 Deployment checklist (summary)

1. Supabase prod project + migrations + redirect URLs
2. Vercel env vars
3. SMTP ถ้าเปิด confirm email
4. Smoke test บน production URL

---

## 14. Risks & mitigations


| Risk                      | Impact                 | Mitigation                                      |
| ------------------------- | ---------------------- | ----------------------------------------------- |
| Email rate limit          | Register/reset ล้มเหลว | ปิด confirm ใน dev; SMTP ใน prod; ข้อความชัดเจน |
| PKCE cross-browser        | Reset link invalid     | Client callback; คำแนุนำ “same browser”         |
| Redirect URL mismatch     | Callback fail          | Cookie + `type=recovery`; docs ระบุ allow list  |
| Missing GRANT on profiles | Permission denied      | Migration `003_profiles_grants.sql`             |
| `service_role` leak       | Full DB bypass         | Code review; ไม่ใส่ใน `NEXT_PUBLIC_`*           |


---

## 15. Roadmap (post-v1)


| Phase    | Features                             | Priority |
| -------- | ------------------------------------ | -------- |
| **v1.1** | Avatar upload (Storage + RLS bucket) | High     |
| **v1.1** | Playwright smoke tests in CI         | Medium   |
| **v1.2** | OAuth (Google)                       | Medium   |
| **v1.3** | Change email / delete account        | Low      |
| **v2**   | Organizations / roles                | Low      |


---

## 16. Open questions


| #   | Question                                            | Owner |
| --- | --------------------------------------------------- | ----- |
| Q1  | Production ใช้ Supabase project แยกจาก dev หรือไม่? | Team  |
| Q2  | เปิด Confirm email บน prod ทันทีหรือหลัง SMTP?      | PM    |
| Q3  | Custom domain บน Vercel ชื่ออะไร?                   | Ops   |


---

## 17. Appendix — Route map


| Route              | Access    | Primary action                         |
| ------------------ | --------- | -------------------------------------- |
| `/`                | Public    | Marketing / links                      |
| `/register`        | Public    | Sign up                                |
| `/login`           | Public    | Sign in                                |
| `/forgot-password` | Public    | Request reset email                    |
| `/reset-password`  | Public*   | Set new password (*session from email) |
| `/auth/callback`   | Public    | Exchange auth code (client)            |
| `/dashboard`       | Protected | View session email                     |
| `/profile`         | Protected | Edit `full_name`                       |


---

## Document history


| Version | Date       | Author | Changes                                  |
| ------- | ---------- | ------ | ---------------------------------------- |
| 1.0     | 2026-06-03 | —      | Initial PRD aligned with implemented MVP |


