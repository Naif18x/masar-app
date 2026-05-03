import { Router, Request, Response } from "express";
import { db } from "@workspace/db";
import { companiesTable, usersTable, invitationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

export const companiesRouter = Router();

function requireAuth(req: Request, res: Response): number | null {
  const userId = req.session?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return userId;
}

// GET /api/companies — companies the current user owns OR belongs to
companiesRouter.get("/", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  try {
    const [currentUser] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!currentUser) { res.status(404).json({ error: "User not found" }); return; }

    const ownedRaw = await db.select().from(companiesTable).where(eq(companiesTable.ownerId, userId));
    const ownedIds = new Set(ownedRaw.map(c => c.id));

    const memberOfRaw: typeof ownedRaw = [];
    if (currentUser.companyId && !ownedIds.has(currentUser.companyId)) {
      const [memberCompany] = await db.select().from(companiesTable).where(eq(companiesTable.id, currentUser.companyId)).limit(1);
      if (memberCompany) memberOfRaw.push(memberCompany);
    }

    const allCompanies = [...ownedRaw, ...memberOfRaw];
    const result = await Promise.all(
      allCompanies.map(async (co) => {
        const members = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, username: usersTable.username, role: usersTable.role, avatarUrl: usersTable.avatarUrl }).from(usersTable).where(eq(usersTable.companyId, co.id));
        // The owner of a company should always appear in its members list,
        // even if they are currently active in a different company they own.
        // Switching active company must NOT remove them from their other companies.
        const isOwned = ownedIds.has(co.id);
        if (isOwned && !members.some(m => m.id === userId)) {
          members.unshift({
            id: currentUser.id,
            name: currentUser.name,
            email: currentUser.email,
            username: currentUser.username,
            role: currentUser.role,
            avatarUrl: currentUser.avatarUrl,
          });
        }
        const pending = await db.select().from(invitationsTable).where(and(eq(invitationsTable.companyId, co.id), eq(invitationsTable.status, "pending")));
        return { ...co, members, pendingCount: pending.length, isOwner: isOwned };
      })
    );
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch companies" });
  }
});

// POST /api/companies — create a new company (manager accounts only)
companiesRouter.post("/", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  const { name } = req.body as { name?: string };
  if (!name?.trim()) {
    res.status(400).json({ error: "Company name is required" });
    return;
  }
  try {
    const [currentUser] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!currentUser) { res.status(401).json({ error: "Unauthorized" }); return; }
    // Only accounts that registered as a manager can create new companies.
    // Member-type accounts (those who signed up to join an existing company) cannot.
    if (currentUser.role !== "manager") {
      res.status(403).json({ error: "Only manager accounts can create companies" });
      return;
    }
    const [company] = await db.insert(companiesTable).values({ name: name.trim(), ownerId: userId }).returning();
    // Assign current user to this newly-created company
    await db.update(usersTable).set({ companyId: company.id }).where(eq(usersTable.id, userId));
    res.status(201).json(company);
  } catch (err) {
    res.status(500).json({ error: "Failed to create company" });
  }
});

// DELETE /api/companies/:id — delete owned company
// Delete a company. Only the owner may delete. All members are kicked first
// (their companyId / customRoleId / teamId are cleared) so they aren't left
// pointing at a stale company. Their accounts are preserved.
companiesRouter.delete("/:id", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  const id = parseInt(req.params.id);
  try {
    const [co] = await db.select().from(companiesTable).where(eq(companiesTable.id, id)).limit(1);
    if (!co || co.ownerId !== userId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    // Kick all members (including the owner) from this company before deleting,
    // so no stale customRole / team / companyId remains after the FK cascade.
    await db
      .update(usersTable)
      .set({ companyId: null, customRoleId: null, teamId: null })
      .where(eq(usersTable.companyId, id));
    await db.delete(companiesTable).where(eq(companiesTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete company" });
  }
});

// POST /api/companies/:id/invite — invite a user to a specific company
companiesRouter.post("/:id/invite", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;
  const companyId = parseInt(req.params.id);
  const { emailOrUsername } = req.body as { emailOrUsername?: string };
  if (!emailOrUsername?.trim()) {
    res.status(400).json({ error: "Email or username required" });
    return;
  }
  try {
    const [co] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId)).limit(1);
    if (!co || co.ownerId !== userId) {
      res.status(403).json({ error: "You do not own this company" });
      return;
    }
    const raw = emailOrUsername.trim();
    const input = raw.replace(/^@/, "");
    const inputLower = input.toLowerCase();
    const allUsers = await db.select().from(usersTable);
    const target = allUsers.find(u =>
      u.email === raw ||
      u.email === input ||
      (u.username ?? "").toLowerCase() === inputLower ||
      u.name.toLowerCase().includes(inputLower)
    );
    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    if (target.companyId === companyId) {
      res.status(409).json({ error: "User already in this company" });
      return;
    }
    // Check for existing pending invitation
    const existing = await db.select().from(invitationsTable).where(
      and(eq(invitationsTable.companyId, companyId), eq(invitationsTable.invitedEmail, target.email), eq(invitationsTable.status, "pending"))
    ).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: "Invitation already sent" });
      return;
    }
    const [inv] = await db.insert(invitationsTable).values({ companyId, invitedByUserId: userId, invitedEmail: target.email, status: "pending" }).returning();
    res.status(201).json(inv);
  } catch (err) {
    res.status(500).json({ error: "Failed to send invitation" });
  }
});
