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

## DB Schema Tables

- `users` — Team members with roles (manager/member)
- `teams` — Organizational teams
- `projects` — Projects with status, priority, progress
- `tasks` — Tasks assigned to users/projects
- `notifications` — User notifications
- `comments` — Task comments

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
