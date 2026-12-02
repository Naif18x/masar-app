# Masar - مسار

منصة لإدارة المهام والفرق والمشاريع.

## التقنيات

- React + Vite + wouter (الواجهة)
- Express (الخادم)
- Drizzle ORM + Supabase PostgreSQL (قاعدة البيانات)
- pnpm workspaces (monorepo)

## المتطلبات

- Node.js 20 أو أحدث
- pnpm (`npm install -g pnpm`)
- مشروع Supabase

## التشغيل محلياً

1. استنسخ المستودع:
   git clone https://github.com/Naif18x/Integrated-Solution.git
   cd Integrated-Solution

2. انسخ `.env.example` إلى `.env` واملأ القيم:
   copy .env.example .env

3. ثبّت الحزم:
   pnpm install

4. جهّز جداول قاعدة البيانات:
   cd lib/db
   pnpm run push-force
   cd ../..

5. شغّل المشروع بنافذتين:
   pnpm --filter @workspace/api-server run dev
   pnpm --filter @workspace/masar run dev

الواجهة: http://localhost:5173
الخادم: http://localhost:8080

## هيكل المشروع

- `artifacts/api-server` خادم Express
- `artifacts/masar` واجهة React
- `lib/` مكتبات مشتركة (db, api-zod, api-client-react)
- `scripts/` سكريبتات مساعدة
