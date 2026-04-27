import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, companiesTable } from "@workspace/db";
import { requireUser } from "../lib/scope";
import {
  CreateUserBody,
  UpdateUserBody,
  GetUserParams,
  UpdateUserParams,
  DeleteUserParams,
  ListUsersResponse,
  GetUserResponse,
  UpdateUserResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/users", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;

  const { companyId } = req.query;
  let scopeCompanyId: number | null = user.companyId ?? null;

  if (typeof companyId === "string" && companyId.trim()) {
    const requested = parseInt(companyId, 10);
    if (Number.isFinite(requested)) {
      const [co] = await db.select().from(companiesTable).where(eq(companiesTable.id, requested)).limit(1);
      if (co && (co.ownerId === user.id || user.companyId === requested)) {
        scopeCompanyId = requested;
      } else {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }
  }

  if (!scopeCompanyId) {
    res.json([]);
    return;
  }

  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.companyId, scopeCompanyId))
    .orderBy(usersTable.createdAt);
  res.json(ListUsersResponse.parse(users));
});

router.post("/users", async (req, res): Promise<void> => {
  // Direct user creation is disabled — use /api/auth/register or invitation flow.
  res.status(403).json({ error: "Forbidden" });
});

async function loadSameTenantUser(targetId: number, requesterCompanyId: number) {
  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, targetId));
  if (!target) return null;
  if (!target.companyId || target.companyId !== requesterCompanyId) return null;
  return target;
}

router.get("/users/:id", async (req, res): Promise<void> => {
  const requester = await requireUser(req, res);
  if (!requester) return;
  if (!requester.companyId) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  // Allow self-read regardless, otherwise must be same tenant.
  let user = null;
  if (params.data.id === requester.id) {
    user = requester;
  } else {
    user = await loadSameTenantUser(params.data.id, requester.companyId);
  }
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(GetUserResponse.parse(user));
});

router.patch("/users/:id", async (req, res): Promise<void> => {
  const requester = await requireUser(req, res);
  if (!requester) return;
  if (!requester.companyId) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const params = UpdateUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  // Only managers may patch other users; users may only patch themselves.
  const isSelf = params.data.id === requester.id;
  if (!isSelf && requester.role !== "manager") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const target = isSelf ? requester : await loadSameTenantUser(params.data.id, requester.companyId);
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  // Field-level authorization: members may only edit their own profile fields.
  // Managers can also edit role/customRoleId/teamId for users in their company.
  const SELF_ALLOWED = new Set(["name", "email", "username", "avatarUrl", "phone", "bio"]);
  const MANAGER_EXTRA = new Set(["role", "customRoleId", "teamId"]);
  const update: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.data as Record<string, unknown>)) {
    if (SELF_ALLOWED.has(k)) {
      update[k] = v;
    } else if (requester.role === "manager" && MANAGER_EXTRA.has(k)) {
      update[k] = v;
    } // silently drop disallowed fields (companyId, password, etc.)
  }
  // companyId, password, and other privileged fields are never settable here.

  if (Object.keys(update).length === 0) {
    res.json(UpdateUserResponse.parse(target));
    return;
  }
  const [user] = await db.update(usersTable).set(update).where(eq(usersTable.id, target.id)).returning();
  res.json(UpdateUserResponse.parse(user));
});

// "Delete" from the Users page is actually a kick: the user is removed from
// the company (companyId / customRoleId / teamId cleared) but their account
// is preserved so they can still log in and accept new invitations elsewhere.
// Only managers can kick. The owner of the company cannot be kicked.
router.delete("/users/:id", async (req, res): Promise<void> => {
  const requester = await requireUser(req, res);
  if (!requester) return;
  if (!requester.companyId || requester.role !== "manager") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const params = DeleteUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (params.data.id === requester.id) {
    res.status(400).json({ error: "Cannot remove yourself" });
    return;
  }
  const target = await loadSameTenantUser(params.data.id, requester.companyId);
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  // Protect the company owner from being kicked from their own company.
  const [company] = await db.select().from(companiesTable).where(eq(companiesTable.id, requester.companyId));
  if (company && company.ownerId === target.id) {
    res.status(400).json({ error: "Cannot remove the company owner" });
    return;
  }
  await db
    .update(usersTable)
    .set({ companyId: null, customRoleId: null, teamId: null })
    .where(eq(usersTable.id, target.id));
  res.sendStatus(204);
});

export default router;
