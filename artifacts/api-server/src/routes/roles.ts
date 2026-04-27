import { Router, Request, Response } from "express";
import { db } from "@workspace/db";
import { rolesTable, usersTable, ALL_PERMISSIONS } from "@workspace/db";
import { eq, and } from "drizzle-orm";

export const rolesRouter = Router();

function requireAuth(req: Request, res: Response): number | null {
  const userId = req.session?.userId;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return null; }
  return userId;
}

async function getUser(userId: number) {
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  return u;
}

function canManageRoles(user: { role: string }): boolean {
  return user.role === "manager";
}

rolesRouter.get("/permissions", (_req, res) => {
  res.json(ALL_PERMISSIONS);
});

rolesRouter.get("/", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  try {
    const user = await getUser(userId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const companyId = user.companyId;
    const roles = companyId
      ? await db.select().from(rolesTable).where(eq(rolesTable.companyId, companyId))
      : [];
    res.json(roles);
  } catch {
    res.status(500).json({ error: "Failed to fetch roles" });
  }
});

rolesRouter.post("/", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  try {
    const user = await getUser(userId);
    if (!user || !canManageRoles(user)) { res.status(403).json({ error: "Forbidden" }); return; }
    const { name, description, permissions } = req.body as { name?: string; description?: string; permissions?: string[] };
    if (!name?.trim()) { res.status(400).json({ error: "Role name required" }); return; }
    const validPerms = (permissions ?? []).filter(p => ALL_PERMISSIONS.includes(p as never));
    const [role] = await db.insert(rolesTable).values({
      name: name.trim(),
      description: description?.trim() ?? null,
      companyId: user.companyId ?? null,
      permissions: validPerms.join(","),
    }).returning();
    res.status(201).json(role);
  } catch {
    res.status(500).json({ error: "Failed to create role" });
  }
});

rolesRouter.patch("/:id", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  try {
    const user = await getUser(userId);
    if (!user || !canManageRoles(user)) { res.status(403).json({ error: "Forbidden" }); return; }
    const id = parseInt(req.params.id);
    const { name, description, permissions } = req.body as { name?: string; description?: string; permissions?: string[] };
    const validPerms = permissions ? (permissions ?? []).filter(p => ALL_PERMISSIONS.includes(p as never)) : undefined;
    const updateData: Record<string, unknown> = {};
    if (name?.trim()) updateData.name = name.trim();
    if (description !== undefined) updateData.description = description.trim();
    if (validPerms !== undefined) updateData.permissions = validPerms.join(",");
    const [role] = await db.update(rolesTable).set(updateData).where(and(eq(rolesTable.id, id), eq(rolesTable.companyId, user.companyId!))).returning();
    if (!role) { res.status(404).json({ error: "Role not found" }); return; }
    res.json(role);
  } catch {
    res.status(500).json({ error: "Failed to update role" });
  }
});

rolesRouter.delete("/:id", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  try {
    const user = await getUser(userId);
    if (!user || !canManageRoles(user) || !user.companyId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const id = parseInt(req.params.id);
    // Verify the role belongs to the requester's company before any side-effects.
    const [target] = await db.select().from(rolesTable).where(and(eq(rolesTable.id, id), eq(rolesTable.companyId, user.companyId))).limit(1);
    if (!target) { res.status(404).json({ error: "Role not found" }); return; }
    // Now safely null out customRoleId only for users in the same company.
    await db.update(usersTable).set({ customRoleId: null }).where(and(eq(usersTable.customRoleId, id), eq(usersTable.companyId, user.companyId)));
    await db.delete(rolesTable).where(and(eq(rolesTable.id, id), eq(rolesTable.companyId, user.companyId)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to delete role" });
  }
});

rolesRouter.post("/assign", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  try {
    const user = await getUser(userId);
    if (!user || !canManageRoles(user) || !user.companyId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { targetUserId, roleId } = req.body as { targetUserId?: number; roleId?: number | null };
    if (!targetUserId) { res.status(400).json({ error: "targetUserId required" }); return; }

    // Target must belong to the same company as the requester.
    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, targetUserId)).limit(1);
    if (!target || !target.companyId || target.companyId !== user.companyId) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // If a role is being assigned, it must also belong to the same company.
    if (roleId != null) {
      const [role] = await db.select().from(rolesTable).where(eq(rolesTable.id, roleId)).limit(1);
      if (!role || !role.companyId || role.companyId !== user.companyId) {
        res.status(404).json({ error: "Role not found" });
        return;
      }
    }

    await db.update(usersTable).set({ customRoleId: roleId ?? null }).where(eq(usersTable.id, targetUserId));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to assign role" });
  }
});
