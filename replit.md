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
- Team management with member assignments (create/delete gated by manage_teams permission)
- User management with role control (manager/member) + custom roles with granular permissions
- **Roles & Permissions system**: managers can create custom roles (Roles tab in Users page) with permissions: manage_teams, manage_users, create_projects, delete_projects, create_tasks, delete_tasks, manage_roles, manage_company, view_analytics
- Custom roles assignable to individual users via Shield icon on user card
- `useAuth().hasPermission(perm)` checks role; managers always have all permissions
- **Dashboard shortcuts**: all 4 stat cards are clickable links (Projects→/projects, Tasks→/tasks, Overdue→/tasks, Teams→/teams) with hover effects
- **Teams — manage members**: UserPlus button on each team card opens a dialog to add/remove members at any time (members optional at creation)
- **AI RBAC enforcement**: AI checks `userRole` and `userPermissions` from session; members blocked from create_project, create_team, add_user, create_role, assign_role; read operations (list_*) remain open to all
- **Project detail**: fully bilingual using t() keys; back arrow direction adapts to language
- Notifications center with read/unread tracking
- Full authentication: login, register (with unique username), session-based
- Profile customization: name, @username, email, avatar upload, password change
- Company/Organization system: two sections — "Companies I Own" (with invite) + "Companies I Belong To" (read-only)
- Invitations system: send by email or @username, accept/decline, badge in sidebar
- New users start without a company until they accept an invitation

## Language System

- `artifacts/masar/src/contexts/language-context.tsx` — Full bilingual AR/EN support
- `useLanguage()` hook provides: `{ lang, setLang, t, dir }` — ~100 translation keys
- Direction (`rtl`/`ltr`) set globally on `<html>` element; pages must NOT use hardcoded `dir="rtl"`
- Language persisted in `localStorage` under key `masar_lang`; toggle in sidebar bottom section
- All pages use `t()` keys — no hardcoded Arabic text in JSX allowed

## DB Schema Tables

- `users` — Team members; columns: `username` (unique), `company_id`, `custom_role_id` (FK→roles), `avatar_url`
- `companies` — Company/organization records; `owner_id` FK to users
- `invitations` — Sent invites with status (pending/accepted/declined)
- `roles` — Custom roles per company; `permissions` stored as comma-separated string
- `teams` — Organizational teams
- `projects` — Projects with status, priority, progress
- `tasks` — Tasks assigned to users/projects; supports single-assignee (`assignee_id`), multi-assignee (via `task_assignees` join), or team (`team_id`)
- `task_assignees` — Many-to-many join (task_id, user_id PK) for multi-assignee tasks
- `notifications` — User notifications; includes `actor_user_id` (who triggered it) and `company_id` (scope)
- `comments` — Task comments

Note: `companies`, `invitations`, `roles`, `task_assignees` tables and the columns `users.custom_role_id`, `tasks.team_id`, `notifications.actor_user_id`, `notifications.company_id` were applied via raw SQL on both the local DB and Supabase (drizzle-kit push prompts interactively and cannot be piped).

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
