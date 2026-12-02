# دليل تشغيل MASAR على نظام Windows

> ملاحظة: هذا المشروع تم تطويره على بيئة Replit (Linux). هذا الدليل يغطي خطوات نقله وتشغيله محلياً على Windows.

---

## 1. المتطلبات الأساسية

| الأداة | الإصدار الموصى به | رابط التحميل |
|--------|---------------------|----------------|
| Node.js | 20.x أو أحدث | https://nodejs.org |
| pnpm | 9.x أو أحدث | `npm install -g pnpm` |
| PowerShell | 7+ (مدمج في Windows 11) | — |
| قاعدة بيانات PostgreSQL | (نستخدم Supabase السحابية حالياً) | https://supabase.com |

---

## 2. تنظيف ملفات Linux

عند نقل المشروع من Replit، يجب حذف جميع الملفات المُولّدة على Linux لأنها تحتوي على binaries خاصة بـ Linux لن تعمل على Windows.

**من جذر المشروع (وليس من داخل artifacts/masar):**

```powershell
# حذف node_modules و pnpm-lock من الجذر
Remove-Item -Recurse -Force node_modules, pnpm-lock.yaml -ErrorAction SilentlyContinue

# حذف جميع node_modules داخل أي مجلد فرعي
Get-ChildItem -Recurse -Directory -Filter node_modules | Remove-Item -Recurse -Force
```

> **مهم:** هذا المشروع يستخدم **pnpm workspace** (monorepo)، لذلك التنظيف يجب أن يكون من الجذر، وليس من داخل كل artifact.

---

## 3. إعداد ملف البيئة (.env)

أنشئ ملف `.env` في **جذر المشروع** يحتوي على:

```env
# قاعدة بيانات Supabase
DATABASE_URL=postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:6543/postgres
SUPABASE_DATABASE_URL=postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:6543/postgres

# مفتاح الجلسات (أي نص عشوائي طويل)
SESSION_SECRET=your-very-long-random-secret-string-here

# (اختياري) منافذ التشغيل
PORT=8080
```

> يمكنك نسخ قيم `DATABASE_URL` من لوحة تحكم Supabase → Project Settings → Database → Connection String.

---

## 4. تثبيت الحزم

```powershell
# من جذر المشروع
pnpm install
```

سيقوم pnpm تلقائياً بتنزيل **binaries خاصة بـ Windows** لـ:
- `@rollup/rollup-win32-x64-msvc`
- `lightningcss-win32-x64-msvc`
- `@tailwindcss/oxide-win32-x64-msvc`

> لا داعي لتثبيتها يدوياً — pnpm يتعرف على نظام التشغيل تلقائياً.

### إذا ظهرت أخطاء "Cannot find module":

```powershell
pnpm install --force
```

---

## 5. مزامنة سكيمة قاعدة البيانات

```powershell
cd lib/db
pnpm run push-force
cd ../..
```

هذا الأمر يُنشئ/يحدّث الجداول في Supabase بدون فقدان البيانات.

---

## 6. تشغيل المشروع

افتح **نافذتين منفصلتين** من PowerShell:

### النافذة 1 — الخادم (Backend)

```powershell
pnpm --filter @workspace/api-server run dev
```

✅ يجب أن تشاهد:
```
[INFO]: Server listening on port 8080
```

### النافذة 2 — الواجهة (Frontend)

```powershell
pnpm --filter @workspace/masar run dev
```

✅ يجب أن تشاهد:
```
VITE v7.x ready in ~1s
➜ Local: http://localhost:5173/
```

> **ملاحظة:** المنفذ الافتراضي لـ Vite على Windows هو **5173** (الـ 18100 خاص ببيئة Replit). لتثبيت المنفذ على 18100:
> ```powershell
> $env:PORT=18100; pnpm --filter @workspace/masar run dev
> ```

---

## 7. الوصول للتطبيق

افتح المتصفح على:
- **الواجهة:** http://localhost:5173
- **API:** http://localhost:8080/api/health

### حسابات تجريبية:
- **مدير:** `salman@masar.sa` / `masar123`
- **عضو:** `rashed@masar.sa` / `masar123`

---

## 8. مشاكل شائعة وحلولها

### ❌ "Address already in use" (المنفذ مشغول)

```powershell
# اعرف الـ Process المستخدم للمنفذ
netstat -ano | findstr :8080

# أنهِ العملية (استبدل PID بالرقم الذي ظهر)
taskkill /F /PID <PID>
```

### ❌ "Cannot find module @rollup/rollup-..."

نسيت تنظيف node_modules من Linux. كرّر الخطوة 2 ثم 4.

### ❌ "ECONNREFUSED" عند الاتصال بقاعدة البيانات

تأكد من أن `DATABASE_URL` في `.env` صحيح، وأن لديك اتصال إنترنت يصل إلى Supabase.

### ❌ مشكلة في تنفيذ السكربتات في PowerShell

قد تحتاج تفعيل سياسة التشغيل:
```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

---

## 9. هيكلة المشروع (للمرجع)

```
masar/
├── artifacts/
│   ├── api-server/      # خادم Express (Port 8080)
│   │   └── src/routes/  # auth.ts, users.ts, companies.ts, ...
│   ├── masar/           # واجهة React + Vite (Port 5173)
│   │   └── src/
│   │       ├── pages/        # صفحات التطبيق
│   │       ├── components/   # المكونات المشتركة
│   │       └── contexts/     # auth-context, language-context
│   └── mockup-sandbox/  # بيئة معاينة المكونات
├── lib/
│   ├── db/              # سكيمة Drizzle ORM
│   ├── api-zod/         # مخططات التحقق
│   └── api-client-react/ # عميل API للواجهة
├── pnpm-workspace.yaml  # إعداد monorepo
└── .env                 # متغيرات البيئة (يجب إنشاؤه يدوياً)
```

---

## 10. الفرق بين بيئة Replit وبيئة Windows

| الجانب | Replit (Linux) | Windows محلياً |
|--------|----------------|------------------|
| Node binaries | linux-x64 | win32-x64 |
| منفذ Vite | 18100 (proxied) | 5173 |
| متغيرات البيئة | تُدار في Secrets | في ملف `.env` |
| قاعدة البيانات | Supabase (نفسها) | Supabase (نفسها) |
| تشغيل التطبيق | Workflows تلقائياً | يدوياً في terminals |
