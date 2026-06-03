# Deploy to Vercel

คู่มือ deploy โปรเจกต์ Next.js + Supabase Auth นี้ขึ้น Vercel

---

## สิ่งที่ต้องมีก่อนเริ่ม

- บัญชี [Vercel](https://vercel.com) + [GitHub](https://github.com) (หรือ GitLab / Bitbucket)
- โปรเจกต์ push ขึ้น Git remote แล้ว
- โปรเจกต์ Supabase (แนะนำแยก **production** จาก local dev)
- รัน SQL แล้ว: `001_profiles.sql`, `003_profiles_grants.sql` (ถ้าเคยเจอ permission denied)

---

## ขั้นตอนที่ 1 — Push โค้ดขึ้น Git

```bash
git add .
git commit -m "Prepare for Vercel deploy"
git push origin main
```

(ใช้ชื่อ branch ตาม repo ของคุณ)

---

## ขั้นตอนที่ 2 — สร้างโปรเจกต์บน Vercel

1. เปิด [vercel.com/new](https://vercel.com/new)
2. **Import** repository `cursor-ai-login-register`
3. Framework Preset: **Next.js** (ตรวจจับอัตโนมัติ)
4. **Root Directory**: ว่าง (ถ้า repo เป็นโปรเจกต์เดียว)  
   ถ้า repo เป็น monorepo ให้ชี้ไปที่โฟลเดอร์ที่มี `package.json` นี้
5. **Build Command**: `npm run build` (ค่าเริ่มต้น)
6. **Output Directory**: ค่าเริ่มต้นของ Next.js (ไม่ต้องใส่ `out` เว้นแต่ใช้ static export)

---

## ขั้นตอนที่ 3 — Environment Variables

ใน Vercel → Project → **Settings** → **Environment Variables** เพิ่ม:

| Name | Value | Environments |
|------|--------|----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` | Production, Preview |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key จาก Supabase → Settings → API | Production, Preview |

**สำคัญ**

- ใช้เฉพาะ **anon public** key
- **อย่า** ใส่ `SUPABASE_SERVICE_ROLE_KEY` ใน Vercel (และอย่าใส่ prefix `NEXT_PUBLIC_` ให้ service role)

---

## ขั้นตอนที่ 4 — Deploy ครั้งแรก

1. กด **Deploy**
2. รอ build จบ → ได้ URL เช่น `https://cursor-ai-login-register.vercel.app`
3. คัดลอก URL นี้ไว้ตั้งค่า Supabase

---

## ขั้นตอนที่ 5 — ตั้งค่า Supabase ให้ตรง URL จริง

Supabase Dashboard → **Authentication** → **URL Configuration**

| ช่อง | ค่า (ตัวอย่าง) |
|------|----------------|
| **Site URL** | `https://your-app.vercel.app` |
| **Redirect URLs** | `https://your-app.vercel.app/auth/callback` |
| | `https://your-app.vercel.app/reset-password` |
| หรือ wildcard | `https://your-app.vercel.app/**` |

ถ้ามี **Preview deployments** (branch อื่น) เพิ่ม preview URL ด้วย เช่น:

`https://cursor-ai-login-register-git-main-username.vercel.app/auth/callback`

หรือใช้ wildcard ภายใต้ `*.vercel.app` ถ้า Supabase โปรเจกต์รองรับ

### Email (production)

- **Confirm email**: เปิดได้ถ้ามี **Custom SMTP**
- Dev บน Vercel preview: อาจปิด Confirm email ชั่วคราวเพื่อลด rate limit

---

## ขั้นตอนที่ 6 — ทดสอบบน URL จริง

บน URL ที่ Vercel ให้ (ไม่ใช่ localhost):

- [ ] Register / Login
- [ ] `/dashboard` ต้อง login
- [ ] Forgot password → เปิดลิงก์ใน **เบราว์เซอร์เดียวกับที่ขอ reset**
- [ ] Profile โหลดและบันทึกชื่อได้

ดูรายละเอียด: [MANUAL_TEST_CHECKLIST.md](./MANUAL_TEST_CHECKLIST.md)

---

## Deploy ครั้งถัดไป

ทุก `git push` ไป branch ที่เชื่อมกับ Vercel จะ trigger build อัตโนมัติ

```bash
git push origin main
```

---

## แก้ปัญหาที่พบบ่อย

### Build ล้มบน Vercel

- ตรวจว่า env vars ตั้งครบทั้ง Production และ Preview
- ดู **Build Logs** ใน Vercel

### Login / Register ได้บน local แต่ไม่ได้บน Vercel

- Redirect URLs ใน Supabase ต้องตรง **โดเมน Vercel** (รวม `https://`)
- Redeploy หลังเปลี่ยน env

### Reset password → login error

- เปิดลิงก์ในเมลด้วย **browser เดียวกับที่กด Forgot password**
- `/auth/callback` ต้องอยู่ใน Redirect URLs

### `permission denied for table profiles`

- รัน `supabase/migrations/003_profiles_grants.sql` บน Supabase production DB

### Email rate limit

- รอ ~1 ชม. หรือปิด Confirm email บน preview
- ใช้ Login ถ้ามี user แล้ว

---

## Custom domain (ถ้ามี)

1. Vercel → Project → **Domains** → Add domain
2. อัปเดต Supabase Site URL + Redirect URLs เป็นโดเมนใหม่
3. Redeploy หรือรอ deployment ถัดไป

---

## อ้างอิง

- [PRODUCTION_DEPLOY_CHECKLIST.md](./PRODUCTION_DEPLOY_CHECKLIST.md)
- [Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
