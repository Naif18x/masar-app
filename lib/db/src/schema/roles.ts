import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

export const rolesTable = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  companyId: integer("company_id").references(() => companiesTable.id, { onDelete: "cascade" }),
  permissions: text("permissions").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type Role = typeof rolesTable.$inferSelect;

export const ALL_PERMISSIONS = [
  "manage_teams",
  "manage_users",
  "create_projects",
  "delete_projects",
  "create_tasks",
  "delete_tasks",
  "manage_roles",
  "manage_company",
  "view_analytics",
  "view_dashboard",
] as const;

export type Permission = typeof ALL_PERMISSIONS[number];

export function parsePermissions(raw: string): Permission[] {
  if (!raw) return [];
  return raw.split(",").filter((p): p is Permission => ALL_PERMISSIONS.includes(p as Permission));
}
