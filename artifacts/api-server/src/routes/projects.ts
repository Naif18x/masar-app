import { Router, type IRouter } from "express";
import { eq, and, inArray, or } from "drizzle-orm";
import { db, projectsTable, tasksTable, projectMembersTable, usersTable } from "@workspace/db";
import { requireUser, requirePermission } from "../lib/scope";
import {
  CreateProjectBody,
  UpdateProjectBody,
  GetProjectParams,
  UpdateProjectParams,
  DeleteProjectParams,
  ListProjectTasksParams,
  ListProjectsResponse,
  GetProjectResponse,
  UpdateProjectResponse,
  ListProjectTasksResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/projects", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.json([]);
    return;
  }
  const projects = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.companyId, user.companyId))
    .orderBy(projectsTable.createdAt);
  res.json(ListProjectsResponse.parse(projects));
});

router.post("/projects", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.status(403).json({ error: "You must belong to a company to create a project" });
    return;
  }
  if (!(await requirePermission(req, res, user, "create_projects"))) return;
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [project] = await db
    .insert(projectsTable)
    .values({ ...parsed.data, companyId: user.companyId, managerId: parsed.data.managerId ?? user.id })
    .returning();
  res.status(201).json(GetProjectResponse.parse(project));
});

router.get("/projects/my-memberships", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) { res.json([]); return; }
  const rows = await db.select({ projectId: projectMembersTable.projectId })
    .from(projectMembersTable)
    .where(eq(projectMembersTable.userId, user.id));
  res.json(rows.map(r => r.projectId));
});

router.get("/projects/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!project || !project.companyId || !user.companyId || project.companyId !== user.companyId) {
    res.status(404).json({ error: "Project not found" });
    return;
  }
  res.json(GetProjectResponse.parse(project));
});

router.patch("/projects/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = UpdateProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!existing || !existing.companyId || !user.companyId || existing.companyId !== user.companyId) {
    res.status(404).json({ error: "Project not found" });
    return;
  }
  const [project] = await db.update(projectsTable).set(parsed.data).where(eq(projectsTable.id, params.data.id)).returning();
  res.json(UpdateProjectResponse.parse(project));
});

router.delete("/projects/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!(await requirePermission(req, res, user, "delete_projects"))) return;
  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [existing] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!existing || !existing.companyId || !user.companyId || existing.companyId !== user.companyId) {
    res.status(404).json({ error: "Project not found" });
    return;
  }
  await db.delete(projectsTable).where(eq(projectsTable.id, params.data.id));
  res.sendStatus(204);
});

router.get("/projects/:id/tasks", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = ListProjectTasksParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!project || !project.companyId || !user.companyId || project.companyId !== user.companyId) {
    res.json([]);
    return;
  }
  const tasks = await db.select().from(tasksTable).where(eq(tasksTable.projectId, params.data.id)).orderBy(tasksTable.createdAt);
  res.json(ListProjectTasksResponse.parse(tasks));
});

// --- Project members ---
router.get("/projects/:id/members", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
  if (!project || !user.companyId || project.companyId !== user.companyId) {
    res.status(404).json({ error: "Project not found" }); return;
  }
  // Defense-in-depth: only return users that ALSO belong to the same company,
  // protecting against legacy/inconsistent rows that could leak PII across tenants.
  const rows = await db
    .select({ id: usersTable.id, name: usersTable.name, username: usersTable.username, email: usersTable.email, avatarUrl: usersTable.avatarUrl })
    .from(projectMembersTable)
    .innerJoin(usersTable, eq(usersTable.id, projectMembersTable.userId))
    .where(and(eq(projectMembersTable.projectId, id), eq(usersTable.companyId, project.companyId!)));
  res.json(rows);
});

router.post("/projects/:id/members", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
  if (!project || !user.companyId || project.companyId !== user.companyId) {
    res.status(404).json({ error: "Project not found" }); return;
  }
  // Only managers or the project owner can add members.
  if (user.role !== "manager" && project.managerId !== user.id) {
    res.status(403).json({ error: "Forbidden" }); return;
  }
  const userId = Number(req.body?.userId);
  if (!Number.isFinite(userId)) { res.status(400).json({ error: "userId required" }); return; }
  // Validate target belongs to same company.
  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!target || target.companyId !== user.companyId) {
    res.status(403).json({ error: "User does not belong to your company" }); return;
  }
  await db.insert(projectMembersTable).values({ projectId: id, userId }).onConflictDoNothing();
  res.status(201).json({ projectId: id, userId });
});

router.post("/projects/:id/members/team", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
  if (!project || !user.companyId || project.companyId !== user.companyId) {
    res.status(404).json({ error: "Project not found" }); return;
  }
  if (user.role !== "manager" && project.managerId !== user.id) {
    res.status(403).json({ error: "Forbidden" }); return;
  }
  const teamId = Number(req.body?.teamId);
  if (!Number.isFinite(teamId)) { res.status(400).json({ error: "teamId required" }); return; }
  // Pull users in the same company who belong to this team.
  const teamUsers = await db.select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.teamId, teamId), eq(usersTable.companyId, user.companyId)));
  if (teamUsers.length === 0) { res.status(200).json({ added: 0 }); return; }
  await db.insert(projectMembersTable)
    .values(teamUsers.map(u => ({ projectId: id, userId: u.id })))
    .onConflictDoNothing();
  res.status(201).json({ added: teamUsers.length });
});

router.delete("/projects/:id/members/:userId", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const id = parseInt(req.params.id, 10);
  const userId = parseInt(req.params.userId, 10);
  if (Number.isNaN(id) || Number.isNaN(userId)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
  if (!project || !user.companyId || project.companyId !== user.companyId) {
    res.status(404).json({ error: "Project not found" }); return;
  }
  if (user.role !== "manager" && project.managerId !== user.id) {
    res.status(403).json({ error: "Forbidden" }); return;
  }
  await db.delete(projectMembersTable)
    .where(and(eq(projectMembersTable.projectId, id), eq(projectMembersTable.userId, userId)));
  res.sendStatus(204);
});

export default router;
