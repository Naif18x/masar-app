import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, commentsTable, tasksTable, projectsTable } from "@workspace/db";
import { requireUser } from "../lib/scope";
import {
  CreateTaskCommentBody,
  CreateTaskCommentParams,
  ListTaskCommentsParams,
  ListTaskCommentsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function taskInUserCompany(taskId: number, companyId: number) {
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task || !task.projectId) return null;
  const [proj] = await db.select().from(projectsTable).where(eq(projectsTable.id, task.projectId));
  if (!proj || !proj.companyId || proj.companyId !== companyId) return null;
  return task;
}

router.get("/tasks/:id/comments", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) { res.json([]); return; }
  const params = ListTaskCommentsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const task = await taskInUserCompany(params.data.id, user.companyId);
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  const comments = await db.select().from(commentsTable).where(eq(commentsTable.taskId, params.data.id)).orderBy(commentsTable.createdAt);
  res.json(ListTaskCommentsResponse.parse(comments));
});

router.post("/tasks/:id/comments", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.status(403).json({ error: "You must belong to a company" });
    return;
  }
  const params = CreateTaskCommentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateTaskCommentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const task = await taskInUserCompany(params.data.id, user.companyId);
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  // Force userId from session — never trust client.
  const { userId: _ignored, ...safe } = parsed.data as Record<string, unknown>;
  const [comment] = await db.insert(commentsTable).values({
    ...safe,
    taskId: params.data.id,
    userId: user.id,
  } as typeof commentsTable.$inferInsert).returning();
  res.status(201).json(comment);
});

export default router;
