import { Router, type IRouter } from "express";
import { eq, and, inArray, or } from "drizzle-orm";
import { db, tasksTable, projectsTable, taskAssigneesTable, usersTable, teamsTable, notificationsTable, projectMembersTable } from "@workspace/db";
import { requireUser, requirePermission } from "../lib/scope";
import { ObjectStorageService } from "../lib/objectStorage";
import { getObjectAclPolicy } from "../lib/objectAcl";
import {
  CreateTaskBody,
  UpdateTaskBody,
  GetTaskParams,
  UpdateTaskParams,
  DeleteTaskParams,
  ReviewTaskParams,
  ReviewTaskBody,
  ListTasksResponse,
  GetTaskResponse,
  UpdateTaskResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

// Per-user throttle for overdue-reminder dispatch (5 minutes).
const lastOverdueRunByUser = new Map<number, number>();
const OVERDUE_THROTTLE_MS = 5 * 60 * 1000;

async function scheduleOverdueReminders(
  req: import("express").Request,
  userId: number,
  companyId: number | null,
  hydrated: Array<{ id: number; status: string; dueDate: Date | string | null; title: string; assigneeId: number | null; assigneeIds: number[] }>,
): Promise<void> {
  const last = lastOverdueRunByUser.get(userId) ?? 0;
  const now = Date.now();
  if (now - last < OVERDUE_THROTTLE_MS) return;
  lastOverdueRunByUser.set(userId, now);

  const nowDate = new Date(now);
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const myOverdue = hydrated.filter((t) =>
    t.status !== "completed"
    && !!t.dueDate && new Date(t.dueDate) < nowDate
    && (t.assigneeId === userId || (t.assigneeIds ?? []).includes(userId))
  );
  if (myOverdue.length === 0) return;

  const { sql } = await import("drizzle-orm");
  // Single round-trip: build VALUES of (taskId, title) and only insert rows
  // where no recent matching notification exists for this user in last 24h.
  const valuesSql = sql.join(
    myOverdue.map((t) => {
      const due = t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : "";
      const token = `[#task-${t.id}]`;
      const message = `المهمة "${t.title}" متأخرة عن الموعد ${due}. ${token}`;
      return sql`(${userId}, ${companyId}, 'task_updated', ${'مهمة متأخرة / Overdue task'}, ${message}, ${token})`;
    }),
    sql`, `,
  );
  await db.execute(sql`
    insert into notifications (user_id, company_id, type, title, message, created_at)
    select v.user_id, v.company_id, v.type, v.title, v.message, now()
    from (values ${valuesSql}) as v(user_id, company_id, type, title, message, token)
    where not exists (
      select 1 from notifications n
      where n.user_id = v.user_id
        and n.type = 'task_updated'
        and n.message like '%' || v.token || '%'
        and n.created_at > ${oneDayAgo}
    )
  `);
  req.log.debug({ userId, count: myOverdue.length }, "overdue reminders dispatched");
}

// Claim ACL ownership on a freshly uploaded object the first time it's
// attached to a task. To prevent ownership-takeover of someone else's
// existing object, we ONLY claim when:
//   - the object exists, AND
//   - it has no ACL yet (first claim), OR the current user is already
//     the owner (idempotent re-attach).
// Returns true on successful claim or no-op (already-owned), false if
// the object cannot be safely claimed (does not exist, owned by someone
// else, or storage error). Callers should reject the request with 403
// when this returns false for a /objects/* attachmentUrl.
async function tryClaimAttachmentAcl(
  attachmentUrl: string | null | undefined,
  userId: number,
  log: { warn: (...args: unknown[]) => void },
): Promise<boolean> {
  if (!attachmentUrl || !attachmentUrl.startsWith("/objects/")) return true;
  try {
    const objectFile = await objectStorageService.getObjectEntityFile(attachmentUrl);
    const existing = await getObjectAclPolicy(objectFile);
    if (existing) {
      // Already owned by someone — only allow if it's already this user.
      return existing.owner === String(userId);
    }
    // No ACL yet — first claim.
    await objectStorageService.trySetObjectEntityAclPolicy(attachmentUrl, {
      owner: String(userId),
      visibility: "private",
    });
    return true;
  } catch (err) {
    log.warn({ err, attachmentUrl }, "Failed to claim ACL on task attachment");
    return false;
  }
}

async function recalcProjectProgress(projectId: number) {
  const allTasks = await db.select().from(tasksTable).where(eq(tasksTable.projectId, projectId));
  if (allTasks.length === 0) return;
  const doneCount = allTasks.filter(t => t.status === "completed").length;
  const progress = Math.round((doneCount / allTasks.length) * 100);
  await db.update(projectsTable).set({ progress }).where(eq(projectsTable.id, projectId));
}

async function getCompanyProjectIds(companyId: number): Promise<number[]> {
  const rows = await db.select({ id: projectsTable.id }).from(projectsTable).where(eq(projectsTable.companyId, companyId));
  return rows.map(r => r.id);
}

// Hydrate tasks with assigneeIds (from join table). Always returns the list with that field.
async function hydrateTasks<T extends { id: number }>(rows: T[]): Promise<Array<T & { assigneeIds: number[] }>> {
  if (rows.length === 0) return [];
  const ids = rows.map(r => r.id);
  const links = await db.select().from(taskAssigneesTable).where(inArray(taskAssigneesTable.taskId, ids));
  const byTask = new Map<number, number[]>();
  for (const l of links) {
    const arr = byTask.get(l.taskId) ?? [];
    arr.push(l.userId);
    byTask.set(l.taskId, arr);
  }
  return rows.map(r => ({ ...r, assigneeIds: byTask.get(r.id) ?? [] }));
}

async function hydrateTask<T extends { id: number }>(row: T): Promise<T & { assigneeIds: number[] }> {
  const [hydrated] = await hydrateTasks([row]);
  return hydrated;
}

// Verify a team belongs to the user's company.
async function teamBelongsToCompany(teamId: number, companyId: number): Promise<boolean> {
  const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, teamId));
  return !!team && team.companyId === companyId;
}

// Filter assigneeIds[] down to users that belong to the requester's company.
async function filterCompanyUsers(userIds: number[], companyId: number): Promise<number[]> {
  if (userIds.length === 0) return [];
  const rows = await db.select({ id: usersTable.id })
    .from(usersTable)
    .where(and(inArray(usersTable.id, userIds), eq(usersTable.companyId, companyId)));
  return rows.map(r => r.id);
}

router.get("/tasks", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.json([]);
    return;
  }

  const { assigneeId, projectId, reviewQueue } = req.query;
  const companyProjectIds = await getCompanyProjectIds(user.companyId);

  if (companyProjectIds.length === 0) {
    res.json([]);
    return;
  }

  const conditions = [inArray(tasksTable.projectId, companyProjectIds)];
  if (assigneeId) {
    const aid = parseInt(assigneeId as string, 10);
    // Match either the primary assignee OR any of the multi-assignees.
    const linkedTaskIds = (await db.select({ taskId: taskAssigneesTable.taskId })
      .from(taskAssigneesTable).where(eq(taskAssigneesTable.userId, aid))).map(r => r.taskId);
    if (linkedTaskIds.length > 0) {
      conditions.push(or(eq(tasksTable.assigneeId, aid), inArray(tasksTable.id, linkedTaskIds))!);
    } else {
      conditions.push(eq(tasksTable.assigneeId, aid));
    }
  }
  if (projectId) {
    const pid = parseInt(projectId as string, 10);
    if (!companyProjectIds.includes(pid)) {
      res.json([]);
      return;
    }
    conditions.push(eq(tasksTable.projectId, pid));
  }
  if (reviewQueue === "true") conditions.push(eq(tasksTable.status, "completed"));

  const tasks = await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt);
  const hydrated = await hydrateTasks(tasks);

  // Best-effort late-task reminders. To avoid hammering DB on this hot read
  // path we throttle per-user (in-memory) to once every 5 minutes, and use a
  // single set-based "insert ... where not exists" query covering all overdue
  // tasks for this user in one round-trip. Dedupe within 24h via message LIKE.
  void scheduleOverdueReminders(req, user.id, user.companyId, hydrated).catch((err) =>
    req.log.warn({ err }, "overdue reminder dispatch failed"),
  );

  res.json(ListTasksResponse.parse(hydrated));
});

router.post("/tasks", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.status(403).json({ error: "You must belong to a company" });
    return;
  }
  if (!(await requirePermission(req, res, user, "create_tasks"))) return;
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  // A task must belong to a project (which carries tenancy).
  if (!parsed.data.projectId) {
    res.status(400).json({ error: "projectId is required" });
    return;
  }
  const [proj] = await db.select().from(projectsTable).where(eq(projectsTable.id, parsed.data.projectId));
  if (!proj || proj.companyId !== user.companyId) {
    res.status(403).json({ error: "Project does not belong to your company" });
    return;
  }
  // Validate teamId belongs to same company if provided.
  if (parsed.data.teamId != null) {
    const ok = await teamBelongsToCompany(parsed.data.teamId, user.companyId);
    if (!ok) {
      res.status(403).json({ error: "Team does not belong to your company" });
      return;
    }
  }
  // Validate single assigneeId belongs to same company if provided.
  if (parsed.data.assigneeId != null) {
    const allowed = await filterCompanyUsers([parsed.data.assigneeId], user.companyId);
    if (allowed.length === 0) {
      res.status(403).json({ error: "Assignee does not belong to your company" });
      return;
    }
  }

  const { assigneeIds, ...taskFields } = parsed.data as typeof parsed.data & { assigneeIds?: number[] };

  // Validate ACL on attachment BEFORE inserting, so we don't leave an orphan task.
  if (typeof taskFields.attachmentUrl === "string") {
    const ok = await tryClaimAttachmentAcl(taskFields.attachmentUrl as string, user.id, req.log);
    if (!ok) {
      res.status(403).json({ error: "Cannot attach this object" });
      return;
    }
  }

  const [task] = await db.insert(tasksTable).values({ ...taskFields, createdById: user.id }).returning();

  // Persist multi-assignees (filtered to same-company members).
  let allowedAssigneeIds: number[] = [];
  if (Array.isArray(assigneeIds) && assigneeIds.length > 0) {
    allowedAssigneeIds = await filterCompanyUsers(assigneeIds, user.companyId);
    if (allowedAssigneeIds.length > 0) {
      await db.insert(taskAssigneesTable).values(allowedAssigneeIds.map(uid => ({ taskId: task.id, userId: uid })));
    }
  }

  // Notify all assignees that they were assigned a new task.
  const notifyIds = new Set<number>(allowedAssigneeIds);
  if (task.assigneeId) notifyIds.add(task.assigneeId);
  notifyIds.delete(user.id);
  if (notifyIds.size > 0) {
    await db.insert(notificationsTable).values(
      Array.from(notifyIds).map(uid => ({
        userId: uid,
        actorUserId: user.id,
        companyId: user.companyId ?? null,
        title: "مهمة جديدة",
        message: `أسند إليك ${user.name} مهمة "${task.title}".`,
        type: "task_assigned" as const,
      }))
    );
  }

  if (task.projectId) {
    await recalcProjectProgress(task.projectId);
  }
  const hydrated = await hydrateTask(task);
  res.status(201).json(GetTaskResponse.parse(hydrated));
});

async function ensureTaskInCompany(taskId: number, companyId: number) {
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) return null;
  if (!task.projectId) return null;
  const [proj] = await db.select().from(projectsTable).where(eq(projectsTable.id, task.projectId));
  if (!proj || proj.companyId !== companyId) return null;
  return task;
}

router.get("/tasks/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = GetTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const task = user.companyId ? await ensureTaskInCompany(params.data.id, user.companyId) : null;
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  const hydrated = await hydrateTask(task);
  res.json(GetTaskResponse.parse(hydrated));
});

router.patch("/tasks/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = UpdateTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const existing = user.companyId ? await ensureTaskInCompany(params.data.id, user.companyId) : null;
  if (!existing || !user.companyId) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  // Edit access: managers always; otherwise must be a current assignee
  // (primary assigneeId or in task_assignees join).
  if (user.role !== "manager") {
    const isPrimary = existing.assigneeId === user.id;
    let isJoined = false;
    if (!isPrimary) {
      const [link] = await db.select().from(taskAssigneesTable)
        .where(and(eq(taskAssigneesTable.taskId, existing.id), eq(taskAssigneesTable.userId, user.id)));
      isJoined = !!link;
    }
    if (!isPrimary && !isJoined) {
      res.status(403).json({ error: "Only assignees or managers can edit this task" });
      return;
    }
  }
  // Disallow orphaning a task; if reassigning, ensure destination project belongs to same tenant.
  if ("projectId" in parsed.data) {
    const newPid = parsed.data.projectId;
    if (!newPid) {
      res.status(400).json({ error: "projectId cannot be null" });
      return;
    }
    if (newPid !== existing.projectId) {
      const [destProj] = await db.select().from(projectsTable).where(eq(projectsTable.id, newPid));
      if (!destProj || destProj.companyId !== user.companyId) {
        res.status(403).json({ error: "Destination project does not belong to your company" });
        return;
      }
    }
  }
  // Validate teamId if changing.
  if ("teamId" in parsed.data && parsed.data.teamId != null) {
    const ok = await teamBelongsToCompany(parsed.data.teamId, user.companyId);
    if (!ok) {
      res.status(403).json({ error: "Team does not belong to your company" });
      return;
    }
  }
  // Validate single assigneeId tenant on PATCH (parity with POST).
  if ("assigneeId" in parsed.data && parsed.data.assigneeId != null) {
    const allowed = await filterCompanyUsers([parsed.data.assigneeId], user.companyId);
    if (allowed.length === 0) {
      res.status(403).json({ error: "Assignee does not belong to your company" });
      return;
    }
  }

  // Privileged/derived field handling on the generic PATCH path:
  // - "approved" / "rejected" must transition only via POST /tasks/:id/review
  //   (manager-only). "pending" (assignee submitting for review) and explicit
  //   null (undo completion) are allowed here.
  const { assigneeIds, reviewStatus, ...rest } =
    parsed.data as typeof parsed.data & { assigneeIds?: number[]; reviewStatus?: unknown };
  const taskFields: Record<string, unknown> = { ...rest };
  if (reviewStatus === null || reviewStatus === "pending") {
    taskFields.reviewStatus = reviewStatus;
  } else if (reviewStatus !== undefined) {
    res.status(403).json({ error: "reviewStatus can only be set via /tasks/:id/review" });
    return;
  }

  // Validate ACL on attachment BEFORE updating.
  if (typeof taskFields.attachmentUrl === "string") {
    const ok = await tryClaimAttachmentAcl(taskFields.attachmentUrl as string, user.id, req.log);
    if (!ok) {
      res.status(403).json({ error: "Cannot attach this object" });
      return;
    }
  }

  const [task] = await db.update(tasksTable).set(taskFields).where(eq(tasksTable.id, params.data.id)).returning();

  // If assigneeIds was explicitly provided, replace the set.
  if (Array.isArray(assigneeIds)) {
    await db.delete(taskAssigneesTable).where(eq(taskAssigneesTable.taskId, task.id));
    if (assigneeIds.length > 0) {
      const allowed = await filterCompanyUsers(assigneeIds, user.companyId);
      if (allowed.length > 0) {
        await db.insert(taskAssigneesTable).values(allowed.map(uid => ({ taskId: task.id, userId: uid })));
      }
    }
  }

  if (task.projectId) await recalcProjectProgress(task.projectId);
  const hydrated = await hydrateTask(task);

  // Notify project owner / task creator when assignee submits proof for review.
  if (reviewStatus === "pending" && task.projectId) {
    const recipients = new Set<number>();
    const [proj] = await db.select().from(projectsTable).where(eq(projectsTable.id, task.projectId));
    if (proj?.managerId) recipients.add(proj.managerId);
    if (existing.createdById) recipients.add(existing.createdById);
    recipients.delete(user.id);
    if (recipients.size > 0) {
      await db.insert(notificationsTable).values(
        Array.from(recipients).map(uid => ({
          userId: uid,
          actorUserId: user.id,
          companyId: user.companyId ?? null,
          title: "مهمة بحاجة للمراجعة",
          message: `قدّم ${user.name} المهمة "${task.title}" للمراجعة.`,
          type: "task_updated" as const,
        }))
      );
    }
  }

  res.json(UpdateTaskResponse.parse(hydrated));
});

router.delete("/tasks/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = DeleteTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const existing = user.companyId ? await ensureTaskInCompany(params.data.id, user.companyId) : null;
  if (!existing) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  // Authorization rule (requirement #6): managers OR a current assignee
  // (primary assigneeId or in task_assignees join) may delete a task,
  // regardless of any "delete_tasks" permission flag.
  if (user.role !== "manager") {
    const isPrimary = existing.assigneeId === user.id;
    let isJoined = false;
    if (!isPrimary) {
      const [link] = await db.select().from(taskAssigneesTable)
        .where(and(eq(taskAssigneesTable.taskId, existing.id), eq(taskAssigneesTable.userId, user.id)));
      isJoined = !!link;
    }
    if (!isPrimary && !isJoined) {
      res.status(403).json({ error: "Only assignees or managers can delete this task" });
      return;
    }
  }
  const projectId = existing.projectId;
  await db.delete(tasksTable).where(eq(tasksTable.id, params.data.id));
  if (projectId) await recalcProjectProgress(projectId);
  res.sendStatus(204);
});

router.post("/tasks/:id/review", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (user.role !== "manager") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const params = ReviewTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = ReviewTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const existing = user.companyId ? await ensureTaskInCompany(params.data.id, user.companyId) : null;
  if (!existing) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  const [task] = await db
    .update(tasksTable)
    .set({ reviewStatus: parsed.data.reviewStatus })
    .where(eq(tasksTable.id, params.data.id))
    .returning();
  const hydrated = await hydrateTask(task);

  // Notify everyone who worked on this task that the manager reviewed it.
  const recipients = new Set<number>();
  if (task.assigneeId) recipients.add(task.assigneeId);
  for (const uid of hydrated.assigneeIds) recipients.add(uid);
  recipients.delete(user.id); // do not notify the reviewing manager themselves
  if (recipients.size > 0) {
    const isApproved = parsed.data.reviewStatus === "approved";
    const title = isApproved ? "تمت الموافقة على مهمتك" : "تم رفض مهمتك";
    const message = isApproved
      ? `وافق ${user.name} على مهمتك "${task.title}".`
      : `رفض ${user.name} مهمتك "${task.title}". الرجاء المراجعة.`;
    await db.insert(notificationsTable).values(
      Array.from(recipients).map(uid => ({
        userId: uid,
        actorUserId: user.id,
        companyId: user.companyId ?? null,
        title,
        message,
        type: "task_updated" as const,
      }))
    );
  }

  res.json(GetTaskResponse.parse(hydrated));
});

export default router;
