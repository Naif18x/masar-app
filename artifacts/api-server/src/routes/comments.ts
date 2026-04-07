import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, commentsTable } from "@workspace/db";
import {
  CreateTaskCommentBody,
  CreateTaskCommentParams,
  ListTaskCommentsParams,
  ListTaskCommentsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/tasks/:id/comments", async (req, res): Promise<void> => {
  const params = ListTaskCommentsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const comments = await db.select().from(commentsTable).where(eq(commentsTable.taskId, params.data.id)).orderBy(commentsTable.createdAt);
  res.json(ListTaskCommentsResponse.parse(comments));
});

router.post("/tasks/:id/comments", async (req, res): Promise<void> => {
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
  const [comment] = await db.insert(commentsTable).values({ taskId: params.data.id, ...parsed.data }).returning();
  res.status(201).json(comment);
});

export default router;
