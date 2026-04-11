import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, tasksTable, projectsTable } from "@workspace/db";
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

router.get("/tasks", async (req, res): Promise<void> => {
  const { assigneeId, projectId, reviewQueue } = req.query;

  const conditions = [];
  if (assigneeId) conditions.push(eq(tasksTable.assigneeId, parseInt(assigneeId as string, 10)));
  if (projectId) conditions.push(eq(tasksTable.projectId, parseInt(projectId as string, 10)));
  if (reviewQueue === "true") conditions.push(eq(tasksTable.status, "completed"));

  const tasks = conditions.length > 0
    ? await db.select().from(tasksTable).where(conditions.length === 1 ? conditions[0] : and(...conditions)).orderBy(tasksTable.createdAt)
    : await db.select().from(tasksTable).orderBy(tasksTable.createdAt);

  res.json(ListTasksResponse.parse(tasks));
});

router.post("/tasks", async (req, res): Promise<void> => {
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [task] = await db.insert(tasksTable).values(parsed.data).returning();
  if (task.projectId) {
    await recalcProjectProgress(task.projectId);
  }
  res.status(201).json(GetTaskResponse.parse(task));
});

router.get("/tasks/:id", async (req, res): Promise<void> => {
  const params = GetTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.id));
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json(GetTaskResponse.parse(task));
});

router.patch("/tasks/:id", async (req, res): Promise<void> => {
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
  const [task] = await db.update(tasksTable).set(parsed.data).where(eq(tasksTable.id, params.data.id)).returning();
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  if (task.projectId && parsed.data.status !== undefined) {
    await recalcProjectProgress(task.projectId);
  }
  res.json(UpdateTaskResponse.parse(task));
});

router.post("/tasks/:id/review", async (req, res): Promise<void> => {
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

  const updateData: Record<string, unknown> = { reviewStatus: parsed.data.reviewStatus };
  if (parsed.data.reviewStatus === "rejected") {
    updateData.status = "in_progress";
  }

  const [task] = await db
    .update(tasksTable)
    .set(updateData)
    .where(eq(tasksTable.id, params.data.id))
    .returning();
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  if (task.projectId) {
    await recalcProjectProgress(task.projectId);
  }
  res.json(GetTaskResponse.parse(task));
});

router.delete("/tasks/:id", async (req, res): Promise<void> => {
  const params = DeleteTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [task] = await db.delete(tasksTable).where(eq(tasksTable.id, params.data.id)).returning();
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  if (task.projectId) {
    await recalcProjectProgress(task.projectId);
  }
  res.sendStatus(204);
});

export default router;
