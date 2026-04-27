import { Router, Request, Response } from "express";
import { db } from "@workspace/db";
import { invitationsTable, usersTable, companiesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

export const invitationsRouter = Router();

function requireAuth(req: Request, res: Response): number | null {
  if (!req.session.userId) {
    res.status(401).json({ error: "غير مسجل الدخول" });
    return null;
  }
  return req.session.userId;
}

invitationsRouter.post("/", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const { emailOrUsername } = req.body as { emailOrUsername?: string };
  if (!emailOrUsername?.trim()) {
    res.status(400).json({ error: "البريد الإلكتروني أو اسم المستخدم مطلوب" });
    return;
  }

  try {
    const sender = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    const senderUser = sender[0];
    if (!senderUser?.companyId) {
      res.status(403).json({ error: "لا تملك شركة لدعوة أعضاء إليها" });
      return;
    }

    const company = await db.select().from(companiesTable).where(eq(companiesTable.id, senderUser.companyId)).limit(1);
    if (!company[0] || company[0].ownerId !== userId) {
      res.status(403).json({ error: "فقط مالك الشركة يمكنه إرسال الدعوات" });
      return;
    }

    const input = emailOrUsername.trim().replace(/^@/, "");
    let targetUser: (typeof usersTable.$inferSelect) | null = null;

    if (input.includes("@") && input.includes(".")) {
      const found = await db.select().from(usersTable).where(eq(usersTable.email, input)).limit(1);
      targetUser = found[0] ?? null;
    } else {
      const found = await db.select().from(usersTable).where(eq(usersTable.username, input)).limit(1);
      targetUser = found[0] ?? null;
    }

    if (!targetUser) {
      res.status(404).json({ error: "المستخدم غير موجود" });
      return;
    }

    if (targetUser.companyId === senderUser.companyId) {
      res.status(409).json({ error: "هذا المستخدم موجود بالفعل في الشركة" });
      return;
    }

    const existing = await db
      .select()
      .from(invitationsTable)
      .where(
        and(
          eq(invitationsTable.companyId, senderUser.companyId),
          eq(invitationsTable.invitedEmail, targetUser.email),
          eq(invitationsTable.status, "pending")
        )
      )
      .limit(1);

    if (existing[0]) {
      res.status(409).json({ error: "تم إرسال دعوة لهذا المستخدم بالفعل" });
      return;
    }

    const [invitation] = await db
      .insert(invitationsTable)
      .values({
        companyId: senderUser.companyId,
        invitedByUserId: userId,
        invitedEmail: targetUser.email,
        status: "pending",
      })
      .returning();

    res.status(201).json({ invitation });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

invitationsRouter.get("/incoming", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  try {
    const user = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user[0]) { res.json([]); return; }

    const invites = await db
      .select()
      .from(invitationsTable)
      .where(
        and(
          eq(invitationsTable.invitedEmail, user[0].email),
          eq(invitationsTable.status, "pending")
        )
      );

    const enriched = await Promise.all(
      invites.map(async (inv) => {
        const company = await db.select().from(companiesTable).where(eq(companiesTable.id, inv.companyId)).limit(1);
        const sender = await db.select().from(usersTable).where(eq(usersTable.id, inv.invitedByUserId)).limit(1);
        return {
          ...inv,
          company: company[0] ?? null,
          sender: sender[0] ? { name: sender[0].name, username: sender[0].username } : null,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

invitationsRouter.get("/outgoing", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  try {
    const user = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user[0]?.companyId) { res.json([]); return; }

    const company = await db.select().from(companiesTable).where(eq(companiesTable.id, user[0].companyId)).limit(1);
    if (!company[0] || company[0].ownerId !== userId) { res.json([]); return; }

    const invites = await db
      .select()
      .from(invitationsTable)
      .where(eq(invitationsTable.companyId, user[0].companyId));

    const enriched = await Promise.all(
      invites.map(async (inv) => {
        const target = await db.select().from(usersTable).where(eq(usersTable.email, inv.invitedEmail)).limit(1);
        return {
          ...inv,
          targetUser: target[0] ? { name: target[0].name, username: target[0].username, avatarUrl: target[0].avatarUrl } : null,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

invitationsRouter.patch("/:id/accept", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  try {
    const user = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user[0]) { res.status(404).json({ error: "المستخدم غير موجود" }); return; }

    const inv = await db
      .select()
      .from(invitationsTable)
      .where(
        and(
          eq(invitationsTable.id, parseInt(req.params.id)),
          eq(invitationsTable.invitedEmail, user[0].email),
          eq(invitationsTable.status, "pending")
        )
      )
      .limit(1);

    if (!inv[0]) { res.status(404).json({ error: "الدعوة غير موجودة" }); return; }

    await db
      .update(invitationsTable)
      .set({ status: "accepted" })
      .where(eq(invitationsTable.id, inv[0].id));

    // Joining another company always demotes the user to "member" — only the
    // user who created a company (its owner) is its leader/manager. Also clear
    // customRoleId so a stale role from a previous company cannot grant
    // permissions in the newly joined company.
    await db
      .update(usersTable)
      .set({ companyId: inv[0].companyId, customRoleId: null, role: "member" })
      .where(eq(usersTable.id, userId));

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

invitationsRouter.patch("/:id/decline", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  try {
    const user = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user[0]) { res.status(404).json({ error: "المستخدم غير موجود" }); return; }

    const inv = await db
      .select()
      .from(invitationsTable)
      .where(
        and(
          eq(invitationsTable.id, parseInt(req.params.id)),
          eq(invitationsTable.invitedEmail, user[0].email),
          eq(invitationsTable.status, "pending")
        )
      )
      .limit(1);

    if (!inv[0]) { res.status(404).json({ error: "الدعوة غير موجودة" }); return; }

    await db
      .update(invitationsTable)
      .set({ status: "declined" })
      .where(eq(invitationsTable.id, inv[0].id));

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});
