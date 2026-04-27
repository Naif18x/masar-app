import { Router, type IRouter } from "express";
import { eq, and, isNull } from "drizzle-orm";
import { db, teamsTable } from "@workspace/db";
import { requireUser, requirePermission } from "../lib/scope";
import {
  CreateTeamBody,
  UpdateTeamBody,
  GetTeamParams,
  UpdateTeamParams,
  DeleteTeamParams,
  ListTeamsResponse,
  GetTeamResponse,
  UpdateTeamResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/teams", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.json([]);
    return;
  }
  const teams = await db.select().from(teamsTable).where(eq(teamsTable.companyId, user.companyId)).orderBy(teamsTable.createdAt);
  res.json(ListTeamsResponse.parse(teams));
});

router.post("/teams", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.status(403).json({ error: "You must belong to a company to create a team" });
    return;
  }
  if (!(await requirePermission(req, res, user, "manage_teams"))) return;
  const parsed = CreateTeamBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [team] = await db.insert(teamsTable).values({ ...parsed.data, companyId: user.companyId }).returning();
  res.status(201).json(GetTeamResponse.parse(team));
});

router.get("/teams/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = GetTeamParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, params.data.id));
  if (!team || !team.companyId || !user.companyId || team.companyId !== user.companyId) {
    res.status(404).json({ error: "Team not found" });
    return;
  }
  res.json(GetTeamResponse.parse(team));
});

router.patch("/teams/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  const params = UpdateTeamParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateTeamBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db.select().from(teamsTable).where(eq(teamsTable.id, params.data.id));
  if (!existing || !existing.companyId || !user.companyId || existing.companyId !== user.companyId) {
    res.status(404).json({ error: "Team not found" });
    return;
  }
  const [team] = await db.update(teamsTable).set(parsed.data).where(eq(teamsTable.id, params.data.id)).returning();
  res.json(UpdateTeamResponse.parse(team));
});

router.delete("/teams/:id", async (req, res): Promise<void> => {
  const user = await requireUser(req, res);
  if (!user) return;
  if (!(await requirePermission(req, res, user, "manage_teams"))) return;
  const params = DeleteTeamParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [existing] = await db.select().from(teamsTable).where(eq(teamsTable.id, params.data.id));
  if (!existing || !existing.companyId || !user.companyId || existing.companyId !== user.companyId) {
    res.status(404).json({ error: "Team not found" });
    return;
  }
  await db.delete(teamsTable).where(eq(teamsTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
