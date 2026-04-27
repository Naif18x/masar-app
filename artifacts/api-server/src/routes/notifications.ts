import { Router, type IRouter } from "express";
import { and, eq, inArray } from "drizzle-orm";
import { db, notificationsTable, usersTable, companiesTable } from "@workspace/db";
import { requireUser } from "../lib/scope";
import {
  CreateNotificationBody,
  MarkNotificationReadParams,
  ListNotificationsResponse,
  MarkNotificationReadResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

type NotificationRow = typeof notificationsTable.$inferSelect;

async function hydrateNotifications(rows: NotificationRow[]) {
  if (rows.length === 0) return [];
  const actorIds = Array.from(new Set(rows.map(r => r.actorUserId).filter((x): x is number => x != null)));
  const companyIds = Array.from(new Set(rows.map(r => r.companyId).filter((x): x is number => x != null)));

  const [actors, companies] = await Promise.all([
    actorIds.length > 0
      ? db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, actorIds))
      : Promise.resolve([] as { id: number; name: string }[]),
    companyIds.length > 0
      ? db.select({ id: companiesTable.id, name: companiesTable.name }).from(companiesTable).where(inArray(companiesTable.id, companyIds))
      : Promise.resolve([] as { id: number; name: string }[]),
  ]);
  const actorMap = new Map(actors.map(a => [a.id, a.name]));
  const companyMap = new Map(companies.map(c => [c.id, c.name]));

  return rows.map(r => ({
    ...r,
    actorName: r.actorUserId != null ? actorMap.get(r.actorUserId) ?? null : null,
    companyName: r.companyId != null ? companyMap.get(r.companyId) ?? null : null,
  }));
}

router.get("/notifications", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, user.id))
    .orderBy(notificationsTable.createdAt);
  const hydrated = await hydrateNotifications(notifications);
  res.json(ListNotificationsResponse.parse(hydrated));
});

router.post("/notifications", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const parsed = CreateNotificationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  // Default actor = current user, default company = current user's active company
  // unless explicitly overridden in the request body.
  const values = {
    ...parsed.data,
    actorUserId: parsed.data.actorUserId ?? user.id,
    companyId: parsed.data.companyId ?? user.companyId ?? null,
  };
  const [notification] = await db.insert(notificationsTable).values(values).returning();
  res.status(201).json(notification);
});

router.patch("/notifications/:id/read", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = MarkNotificationReadParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [notification] = await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(and(eq(notificationsTable.id, params.data.id), eq(notificationsTable.userId, user.id)))
    .returning();
  if (!notification) {
    res.status(404).json({ error: "Notification not found" });
    return;
  }
  res.json(MarkNotificationReadResponse.parse(notification));
});

export default router;
