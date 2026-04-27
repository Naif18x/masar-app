import type { Request, Response } from "express";
import { db, usersTable, rolesTable, parsePermissions, type Permission } from "@workspace/db";
import { eq, and } from "drizzle-orm";

export async function requireUser(req: Request, res: Response) {
  const userId = req.session?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return null;
  }
  return user;
}

export function getRequestedCompanyId(req: Request): number | null {
  const raw = req.query.companyId;
  if (typeof raw !== "string" || !raw.trim()) return null;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) ? n : null;
}

export async function userHasPermission(
  user: typeof usersTable.$inferSelect,
  perm: Permission,
): Promise<boolean> {
  if (user.role === "manager") return true;
  if (!user.customRoleId || !user.companyId) return false;
  // Tenant-bind the role lookup: a custom role grants permissions only when
  // it lives in the same company as the requesting user. This prevents
  // privilege carry-over after company switches or invitation accepts.
  const [role] = await db
    .select()
    .from(rolesTable)
    .where(and(eq(rolesTable.id, user.customRoleId), eq(rolesTable.companyId, user.companyId)))
    .limit(1);
  if (!role) return false;
  return parsePermissions(role.permissions).includes(perm);
}

export async function requirePermission(
  req: Request,
  res: Response,
  user: typeof usersTable.$inferSelect,
  perm: Permission,
): Promise<boolean> {
  const ok = await userHasPermission(user, perm);
  if (!ok) {
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}
