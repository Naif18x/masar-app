import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable, rolesTable, companiesTable, parsePermissions } from "@workspace/db";
import { eq } from "drizzle-orm";

declare module "express-session" {
  interface SessionData {
    userId: number;
  }
}

export const authRouter = Router();

function stripPassword<T extends { passwordHash?: string | null }>(user: T) {
  const { passwordHash: _, ...safe } = user;
  return safe;
}

authRouter.post("/login", async (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    res.status(400).json({ error: "البريد الإلكتروني وكلمة المرور مطلوبان" });
    return;
  }

  try {
    const users = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    const user = users[0];

    if (!user || !user.passwordHash) {
      res.status(401).json({ error: "بيانات الدخول غير صحيحة" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "بيانات الدخول غير صحيحة" });
      return;
    }

    req.session.userId = user.id;
    res.json({ user: stripPassword(user) });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

authRouter.get("/check-username", async (req: Request, res: Response) => {
  const { username } = req.query as { username?: string };
  if (!username?.trim()) {
    res.status(400).json({ error: "اسم المستخدم مطلوب" });
    return;
  }
  const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  if (clean.length < 3) {
    res.json({ available: false, reason: "اسم المستخدم يجب أن يكون 3 أحرف على الأقل" });
    return;
  }
  try {
    const existing = await db.select().from(usersTable).where(eq(usersTable.username, clean)).limit(1);
    const currentUserId = req.session.userId;
    const isSelf = existing[0] && existing[0].id === currentUserId;
    res.json({ available: !existing[0] || isSelf });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

authRouter.post("/register", async (req: Request, res: Response) => {
  const { name, email, password, username, accountType, companyName } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    username?: string;
    accountType?: "manager" | "member";
    companyName?: string;
  };

  if (!name || !email || !password || !username) {
    res.status(400).json({ error: "الاسم واسم المستخدم والبريد الإلكتروني وكلمة المرور مطلوبة" });
    return;
  }

  const role: "manager" | "member" = accountType === "manager" ? "manager" : "member";
  const trimmedCompanyName = companyName?.trim() ?? "";
  if (role === "manager" && !trimmedCompanyName) {
    res.status(400).json({ error: "اسم الشركة مطلوب لحساب المدير" });
    return;
  }

  const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  if (cleanUsername.length < 3) {
    res.status(400).json({ error: "اسم المستخدم يجب أن يكون 3 أحرف على الأقل (حروف إنجليزية وأرقام وشرطة سفلية)" });
    return;
  }

  if (password.length < 6) {
    res.status(400).json({ error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل" });
    return;
  }

  try {
    const [existingEmail] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (existingEmail) {
      res.status(409).json({ error: "البريد الإلكتروني مستخدم بالفعل" });
      return;
    }

    const [existingUsername] = await db.select().from(usersTable).where(eq(usersTable.username, cleanUsername)).limit(1);
    if (existingUsername) {
      res.status(409).json({ error: "اسم المستخدم مأخوذ، جرب اسماً آخر" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [newUser] = await db
      .insert(usersTable)
      .values({ name, email, username: cleanUsername, role, passwordHash })
      .returning();

    let finalUser = newUser;
    if (role === "manager") {
      const [company] = await db
        .insert(companiesTable)
        .values({ name: trimmedCompanyName, ownerId: newUser.id })
        .returning();
      const [updated] = await db
        .update(usersTable)
        .set({ companyId: company.id })
        .where(eq(usersTable.id, newUser.id))
        .returning();
      finalUser = updated;
    }

    req.session.userId = finalUser.id;
    res.status(201).json({ user: stripPassword(finalUser) });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

authRouter.post("/logout", (req: Request, res: Response) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ ok: true });
  });
});

authRouter.patch("/profile", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "غير مسجل الدخول" });
    return;
  }

  const { name, email, avatarUrl, username } = req.body as {
    name?: string;
    email?: string;
    avatarUrl?: string;
    username?: string;
  };

  try {
    if (email) {
      const existing = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.email, email))
        .limit(1);
      if (existing[0] && existing[0].id !== req.session.userId) {
        res.status(409).json({ error: "البريد الإلكتروني مستخدم بالفعل" });
        return;
      }
    }

    if (username) {
      const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
      if (cleanUsername.length < 3) {
        res.status(400).json({ error: "اسم المستخدم يجب أن يكون 3 أحرف على الأقل" });
        return;
      }
      const existing = await db.select().from(usersTable).where(eq(usersTable.username, cleanUsername)).limit(1);
      if (existing[0] && existing[0].id !== req.session.userId) {
        res.status(409).json({ error: "اسم المستخدم مأخوذ، جرب اسماً آخر" });
        return;
      }
    }

    const updates: Partial<typeof usersTable.$inferInsert> = {};
    if (name?.trim()) updates.name = name.trim();
    if (email?.trim()) updates.email = email.trim();
    if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl || null;
    if (username?.trim()) updates.username = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "لا توجد بيانات للتحديث" });
      return;
    }

    const updated = await db
      .update(usersTable)
      .set(updates)
      .where(eq(usersTable.id, req.session.userId))
      .returning();

    res.json({ user: stripPassword(updated[0]) });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

authRouter.patch("/password", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "غير مسجل الدخول" });
    return;
  }

  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };

  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: "كلمة المرور الحالية والجديدة مطلوبتان" });
    return;
  }

  if (newPassword.length < 6) {
    res.status(400).json({ error: "كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل" });
    return;
  }

  try {
    const users = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.session.userId))
      .limit(1);

    if (!users[0]?.passwordHash) {
      res.status(400).json({ error: "لا يمكن تغيير كلمة المرور" });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, users[0].passwordHash);
    if (!valid) {
      res.status(401).json({ error: "كلمة المرور الحالية غير صحيحة" });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await db
      .update(usersTable)
      .set({ passwordHash: newHash })
      .where(eq(usersTable.id, req.session.userId));

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

// Permanently delete the currently logged-in user's account. Requires the
// user's password as confirmation. If the user owns any company, the request
// is rejected — they must transfer ownership (or have the company removed)
// first so other members are not orphaned.
authRouter.delete("/account", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "غير مسجل الدخول" });
    return;
  }
  const { password } = req.body as { password?: string };
  if (!password) {
    res.status(400).json({ error: "كلمة المرور مطلوبة لتأكيد الحذف" });
    return;
  }
  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.session.userId))
      .limit(1);
    if (!user || !user.passwordHash) {
      res.status(404).json({ error: "المستخدم غير موجود" });
      return;
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "كلمة المرور غير صحيحة" });
      return;
    }
    const ownedCompanies = await db
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.ownerId, user.id));
    if (ownedCompanies.length > 0) {
      res.status(400).json({
        error:
          "لا يمكن حذف الحساب وأنت تملك شركة. الرجاء نقل ملكية الشركة أو حذفها أولاً.",
      });
      return;
    }
    await db.delete(usersTable).where(eq(usersTable.id, user.id));
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.json({ ok: true });
    });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

authRouter.patch("/active-company", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "غير مسجل الدخول" });
    return;
  }
  const { companyId } = req.body as { companyId?: number | string };
  const cid = typeof companyId === "string" ? parseInt(companyId, 10) : companyId;
  if (!cid || !Number.isFinite(cid)) {
    res.status(400).json({ error: "معرف الشركة مطلوب" });
    return;
  }
  try {
    const [co] = await db.select().from(companiesTable).where(eq(companiesTable.id, cid)).limit(1);
    if (!co) {
      res.status(404).json({ error: "الشركة غير موجودة" });
      return;
    }
    // Only allow switching to a company the user owns
    if (co.ownerId !== req.session.userId) {
      res.status(403).json({ error: "لا يمكنك التبديل إلى شركة لا تملكها" });
      return;
    }
    // Clear customRoleId on company switch — custom roles are tenant-bound
    // and a stale role from another company must not carry permissions over.
    const [updated] = await db
      .update(usersTable)
      .set({ companyId: cid, customRoleId: null })
      .where(eq(usersTable.id, req.session.userId))
      .returning();
    res.json({ user: stripPassword(updated) });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});

authRouter.get("/me", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "غير مسجل الدخول" });
    return;
  }

  try {
    const users = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
    if (!users[0]) {
      req.session.destroy(() => {});
      res.status(401).json({ error: "المستخدم غير موجود" });
      return;
    }
    const user = users[0];
    let permissions: string[] = [];
    if (user.role === "manager") {
      permissions = ["manage_teams","manage_users","create_projects","delete_projects","create_tasks","delete_tasks","manage_roles","manage_company","view_analytics"];
    } else if (user.customRoleId) {
      const [customRole] = await db.select().from(rolesTable).where(eq(rolesTable.id, user.customRoleId)).limit(1);
      if (customRole) permissions = parsePermissions(customRole.permissions);
    }
    res.json({ user: { ...stripPassword(user), permissions } });
  } catch (err) {
    res.status(500).json({ error: "خطأ في الخادم" });
  }
});
