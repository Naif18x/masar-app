# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Contains MASAR — an intelligent Project and Team Management System.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + shadcn/ui + Tailwind + Recharts + Wouter

## Application: MASAR

A full-stack Project and Team Management System with:
- Dashboard with real-time statistics, charts, and activity feed
- Project management (create, edit, track progress)
- Task management (assign, filter by status/priority)
- Team management with member assignments
- User management with role control (manager/member)
- Notifications center with read/unread tracking
- Full authentication: login, register (with unique username), session-based
- Profile customization: name, @username, email, avatar upload, password change
- Company/Organization system: users belong to a company, company owners invite others
- Invitations system: send by email or @username, accept/decline, badge in sidebar
- New users start without a company until they accept an invitation

## Language System

- `artifacts/masar/src/contexts/language-context.tsx` — Full bilingual AR/EN support
- `useLanguage()` hook provides: `{ lang, setLang, t, dir }` — ~100 translation keys
- Direction (`rtl`/`ltr`) set globally on `<html>` element; pages must NOT use hardcoded `dir="rtl"`
- Language persisted in `localStorage` under key `masar_lang`; toggle in sidebar bottom section
- All pages use `t()` keys — no hardcoded Arabic text in JSX allowed

## DB Schema Tables

- `users` — Team members; columns: `username` (unique), `company_id`, `avatar_url`
- `companies` — Company/organization records
- `invitations` — Sent invites with status (pending/accepted/declined)
- `teams` — Organizational teams
- `projects` — Projects with status, priority, progress
- `tasks` — Tasks assigned to users/projects
- `notifications` — User notifications
- `comments` — Task comments

Note: `companies` and `invitations` tables were created via raw SQL (not drizzle push).

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
