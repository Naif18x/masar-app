import { Router, type IRouter } from "express";
import { eq, and, inArray } from "drizzle-orm";
import { db, tasksTable, projectsTable } from "@workspace/db";
import { requireUser, requirePermission } from "../lib/scope";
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
  if (assigneeId) conditions.push(eq(tasksTable.assigneeId, parseInt(assigneeId as string, 10)));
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
  res.json(ListTasksResponse.parse(tasks));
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
  const [task] = await db.insert(tasksTable).values(parsed.data).returning();
  if (task.projectId) {
    await recalcProjectProgress(task.projectId);
  }
  res.status(201).json(GetTaskResponse.parse(task));
});

async function ensureTaskInCompany(taskId: number, companyId: number) {
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) return null;
  // A task without a project cannot be tenant-attributed; deny by default.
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
  res.json(GetTaskResponse.parse(task));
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
  if (!existing) {
    res.status(404).json({ error: "Task not found" });
    return;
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
  const [task] = await db.update(tasksTable).set(parsed.data).where(eq(tasksTable.id, params.data.id)).returning();
  if (task.projectId) await recalcProjectProgress(task.projectId);
  res.json(UpdateTaskResponse.parse(task));
});

router.delete("/tasks/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!(await requirePermission(req, res, user, "delete_tasks"))) return;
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
  const projectId = existing.projectId;
  await db.delete(tasksTable).where(eq(tasksTable.id, params.data.id));
  if (projectId) await recalcProjectProgress(projectId);
  res.sendStatus(204);
});

router.post("/tasks/:id/review", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  // Reviewing tasks is a manager-only action.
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
  res.json(GetTaskResponse.parse(task));
});

export default router;
