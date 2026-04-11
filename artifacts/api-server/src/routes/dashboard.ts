import { Router, type IRouter } from "express";
import { eq, count, sql } from "drizzle-orm";
import { db, projectsTable, tasksTable, usersTable, teamsTable } from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetRecentActivityResponse,
  GetTeamPerformanceResponse,
  GetTaskStatsResponse,
  GetMemberDashboardSummaryResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const [projectStats] = await db
    .select({
      total: count(),
      active: sql<number>`count(*) filter (where status = 'active')`,
      completed: sql<number>`count(*) filter (where status = 'completed')`,
    })
    .from(projectsTable);

  const [taskStats] = await db
    .select({
      total: count(),
      completed: sql<number>`count(*) filter (where status = 'completed')`,
      overdue: sql<number>`count(*) filter (where status = 'overdue')`,
      inProgress: sql<number>`count(*) filter (where status = 'in_progress')`,
    })
    .from(tasksTable);

  const [memberCount] = await db.select({ total: count() }).from(usersTable);
  const [teamCount] = await db.select({ total: count() }).from(teamsTable);

  const summary = {
    totalProjects: Number(projectStats?.total ?? 0),
    activeProjects: Number(projectStats?.active ?? 0),
    completedProjects: Number(projectStats?.completed ?? 0),
    totalTasks: Number(taskStats?.total ?? 0),
    completedTasks: Number(taskStats?.completed ?? 0),
    overdueTasks: Number(taskStats?.overdue ?? 0),
    inProgressTasks: Number(taskStats?.inProgress ?? 0),
    totalTeamMembers: Number(memberCount?.total ?? 0),
    totalTeams: Number(teamCount?.total ?? 0),
  };

  res.json(GetDashboardSummaryResponse.parse(summary));
});

router.get("/dashboard/activity", async (_req, res): Promise<void> => {
  const recentTasks = await db
    .select({
      id: tasksTable.id,
      type: sql<string>`'task'`,
      description: sql<string>`concat('Task updated: ', tasks.title)`,
      entityName: tasksTable.title,
      userName: usersTable.name,
      createdAt: tasksTable.updatedAt,
    })
    .from(tasksTable)
    .leftJoin(usersTable, eq(tasksTable.assigneeId, usersTable.id))
    .orderBy(sql`tasks.updated_at desc`)
    .limit(5);

  const recentProjects = await db
    .select({
      id: projectsTable.id,
      type: sql<string>`'project'`,
      description: sql<string>`concat('Project updated: ', projects.name)`,
      entityName: projectsTable.name,
      userName: usersTable.name,
      createdAt: projectsTable.updatedAt,
    })
    .from(projectsTable)
    .leftJoin(usersTable, eq(projectsTable.managerId, usersTable.id))
    .orderBy(sql`projects.updated_at desc`)
    .limit(5);

  const allActivity = [...recentTasks, ...recentProjects]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);

  res.json(GetRecentActivityResponse.parse(allActivity));
});

router.get("/dashboard/performance", async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable);

  const performance = await Promise.all(
    users.map(async (user) => {
      const [stats] = await db
        .select({
          total: count(),
          completed: sql<number>`count(*) filter (where status = 'completed')`,
          overdue: sql<number>`count(*) filter (where status = 'overdue')`,
        })
        .from(tasksTable)
        .where(eq(tasksTable.assigneeId, user.id));

      const total = Number(stats?.total ?? 0);
      const completed = Number(stats?.completed ?? 0);
      const overdue = Number(stats?.overdue ?? 0);

      return {
        userId: user.id,
        userName: user.name,
        completedTasks: completed,
        totalTasks: total,
        completionRate: total > 0 ? Math.round((completed / total) * 100) / 100 : 0,
        overdueTasks: overdue,
      };
    })
  );

  res.json(GetTeamPerformanceResponse.parse(performance));
});

router.get("/dashboard/task-stats", async (_req, res): Promise<void> => {
  const [stats] = await db
    .select({
      todo: sql<number>`count(*) filter (where status = 'todo')`,
      inProgress: sql<number>`count(*) filter (where status = 'in_progress')`,
      completed: sql<number>`count(*) filter (where status = 'completed')`,
      overdue: sql<number>`count(*) filter (where status = 'overdue')`,
      lowPriority: sql<number>`count(*) filter (where priority = 'low')`,
      mediumPriority: sql<number>`count(*) filter (where priority = 'medium')`,
      highPriority: sql<number>`count(*) filter (where priority = 'high')`,
      criticalPriority: sql<number>`count(*) filter (where priority = 'critical')`,
    })
    .from(tasksTable);

  const taskStats = {
    todo: Number(stats?.todo ?? 0),
    inProgress: Number(stats?.inProgress ?? 0),
    completed: Number(stats?.completed ?? 0),
    overdue: Number(stats?.overdue ?? 0),
    byPriority: {
      low: Number(stats?.lowPriority ?? 0),
      medium: Number(stats?.mediumPriority ?? 0),
      high: Number(stats?.highPriority ?? 0),
      critical: Number(stats?.criticalPriority ?? 0),
    },
  };

  res.json(GetTaskStatsResponse.parse(taskStats));
});

router.get("/dashboard/member-summary", async (req, res): Promise<void> => {
  const { userId } = req.query;
  if (!userId) {
    res.status(400).json({ error: "userId required" });
    return;
  }
  const uid = parseInt(userId as string, 10);

  const [stats] = await db
    .select({
      myTasks: count(),
      myCompleted: sql<number>`count(*) filter (where status = 'completed')`,
      myInProgress: sql<number>`count(*) filter (where status = 'in_progress')`,
      myOverdue: sql<number>`count(*) filter (where status = 'overdue')`,
      pendingReview: sql<number>`count(*) filter (where status = 'completed' and (review_status is null or review_status = 'pending'))`,
    })
    .from(tasksTable)
    .where(eq(tasksTable.assigneeId, uid));

  const total = Number(stats?.myTasks ?? 0);
  const completed = Number(stats?.myCompleted ?? 0);

  const summary = {
    myTasks: total,
    myCompleted: completed,
    myInProgress: Number(stats?.myInProgress ?? 0),
    myOverdue: Number(stats?.myOverdue ?? 0),
    completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    pendingReview: Number(stats?.pendingReview ?? 0),
  };

  res.json(GetMemberDashboardSummaryResponse.parse(summary));
});

export default router;
