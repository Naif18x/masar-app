import { Router, type IRouter } from "express";
import { eq, and, count, sql, inArray } from "drizzle-orm";
import { db, projectsTable, tasksTable, usersTable, teamsTable } from "@workspace/db";
import { requireUser, userHasPermission } from "../lib/scope";

async function requireDashboardAccess(req: Parameters<typeof requireUser>[0], res: Parameters<typeof requireUser>[1]) {
  const user = await requireUser(req, res);
  if (!user) return null;
  if (!(await userHasPermission(user, "view_dashboard"))) {
    res.status(403).json({ error: "Forbidden" });
    return null;
  }
  return user;
}
import {
  GetDashboardSummaryResponse,
  GetRecentActivityResponse,
  GetTeamPerformanceResponse,
  GetTaskStatsResponse,
  GetMemberDashboardSummaryResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const EMPTY_SUMMARY = {
  totalProjects: 0, activeProjects: 0, completedProjects: 0,
  totalTasks: 0, completedTasks: 0, overdueTasks: 0, inProgressTasks: 0,
  totalTeamMembers: 0, totalTeams: 0,
};

const EMPTY_TASK_STATS = {
  todo: 0, inProgress: 0, completed: 0, overdue: 0,
  byPriority: { low: 0, medium: 0, high: 0, critical: 0 },
};

async function getCompanyProjectIds(companyId: number): Promise<number[]> {
  const rows = await db.select({ id: projectsTable.id }).from(projectsTable).where(eq(projectsTable.companyId, companyId));
  return rows.map(r => r.id);
}

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const user = await requireDashboardAccess(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.json(GetDashboardSummaryResponse.parse(EMPTY_SUMMARY));
    return;
  }

  const [projectStats] = await db
    .select({
      total: count(),
      active: sql<number>`count(*) filter (where status = 'active')`,
      completed: sql<number>`count(*) filter (where status = 'completed')`,
    })
    .from(projectsTable)
    .where(eq(projectsTable.companyId, user.companyId));

  const projectIds = await getCompanyProjectIds(user.companyId);
  const taskStats = projectIds.length > 0
    ? (await db
        .select({
          total: count(),
          completed: sql<number>`count(*) filter (where status = 'completed')`,
          overdue: sql<number>`count(*) filter (where status = 'overdue')`,
          inProgress: sql<number>`count(*) filter (where status = 'in_progress')`,
        })
        .from(tasksTable)
        .where(inArray(tasksTable.projectId, projectIds)))[0]
    : { total: 0, completed: 0, overdue: 0, inProgress: 0 };

  const [memberCount] = await db.select({ total: count() }).from(usersTable).where(eq(usersTable.companyId, user.companyId));
  const [teamCount] = await db.select({ total: count() }).from(teamsTable).where(eq(teamsTable.companyId, user.companyId));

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

router.get("/dashboard/activity", async (req, res): Promise<void> => {
  const user = await requireDashboardAccess(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.json([]);
    return;
  }
  const projectIds = await getCompanyProjectIds(user.companyId);
  if (projectIds.length === 0) {
    res.json([]);
    return;
  }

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
    .where(inArray(tasksTable.projectId, projectIds))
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
    .where(eq(projectsTable.companyId, user.companyId))
    .orderBy(sql`projects.updated_at desc`)
    .limit(5);

  const allActivity = [...recentTasks, ...recentProjects]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);

  res.json(GetRecentActivityResponse.parse(allActivity));
});

router.get("/dashboard/performance", async (req, res): Promise<void> => {
  const user = await requireDashboardAccess(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.json([]);
    return;
  }
  const users = await db.select().from(usersTable).where(eq(usersTable.companyId, user.companyId));
  const projectIds = await getCompanyProjectIds(user.companyId);

  const performance = await Promise.all(
    users.map(async (u) => {
      const conditions = projectIds.length > 0
        ? and(eq(tasksTable.assigneeId, u.id), inArray(tasksTable.projectId, projectIds))
        : eq(tasksTable.assigneeId, u.id);

      const [stats] = projectIds.length > 0 ? await db
        .select({
          total: count(),
          completed: sql<number>`count(*) filter (where status = 'completed')`,
          overdue: sql<number>`count(*) filter (where status = 'overdue')`,
        })
        .from(tasksTable)
        .where(conditions) : [{ total: 0, completed: 0, overdue: 0 }];

      const total = Number(stats?.total ?? 0);
      const completed = Number(stats?.completed ?? 0);
      const overdue = Number(stats?.overdue ?? 0);

      return {
        userId: u.id,
        userName: u.name,
        completedTasks: completed,
        totalTasks: total,
        completionRate: total > 0 ? Math.round((completed / total) * 100) / 100 : 0,
        overdueTasks: overdue,
      };
    })
  );

  res.json(GetTeamPerformanceResponse.parse(performance));
});

router.get("/dashboard/task-stats", async (req, res): Promise<void> => {
  const user = await requireDashboardAccess(req, res);
  if (!user) return;
  if (!user.companyId) {
    res.json(GetTaskStatsResponse.parse(EMPTY_TASK_STATS));
    return;
  }
  const projectIds = await getCompanyProjectIds(user.companyId);
  if (projectIds.length === 0) {
    res.json(GetTaskStatsResponse.parse(EMPTY_TASK_STATS));
    return;
  }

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
    .from(tasksTable)
    .where(inArray(tasksTable.projectId, projectIds));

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
  const user = await requireDashboardAccess(req, res);
  if (!user) return;
  const { userId } = req.query;
  if (!userId) {
    res.status(400).json({ error: "userId required" });
    return;
  }
  const uid = parseInt(userId as string, 10);
  if (uid !== user.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (!user.companyId) {
    res.json(GetMemberDashboardSummaryResponse.parse({
      myTasks: 0, myCompleted: 0, myInProgress: 0, myOverdue: 0, completionRate: 0, pendingReview: 0,
    }));
    return;
  }
  const projectIds = await getCompanyProjectIds(user.companyId);
  if (projectIds.length === 0) {
    res.json(GetMemberDashboardSummaryResponse.parse({
      myTasks: 0, myCompleted: 0, myInProgress: 0, myOverdue: 0, completionRate: 0, pendingReview: 0,
    }));
    return;
  }

  const [stats] = await db
    .select({
      myTasks: count(),
      myCompleted: sql<number>`count(*) filter (where status = 'completed')`,
      myInProgress: sql<number>`count(*) filter (where status = 'in_progress')`,
      myOverdue: sql<number>`count(*) filter (where status = 'overdue')`,
      pendingReview: sql<number>`count(*) filter (where status = 'completed' and (review_status is null or review_status = 'pending'))`,
    })
    .from(tasksTable)
    .where(and(eq(tasksTable.assigneeId, uid), inArray(tasksTable.projectId, projectIds)));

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
