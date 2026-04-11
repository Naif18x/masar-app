import { useGetDashboardSummary, useGetRecentActivity, useGetTeamPerformance, useGetTaskStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { FolderKanban, CheckSquare, Users, Clock, TrendingUp, Activity } from "lucide-react";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/language-context";
import { useLocation } from "wouter";

const COLORS = ["hsl(185,85%,35%)", "hsl(220,80%,55%)", "hsl(142,60%,50%)", "hsl(0,75%,60%)"];

export function Dashboard() {
  const { t } = useLanguage();
  const [, navigate] = useLocation();
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: activity, isLoading: activityLoading } = useGetRecentActivity();
  const { data: performance, isLoading: perfLoading } = useGetTeamPerformance();
  const { data: taskStats, isLoading: statsLoading } = useGetTaskStats();

  const pieData = taskStats ? [
    { name: t("tasks.todo"),   value: taskStats.todo },
    { name: t("tasks.doing"),  value: taskStats.inProgress },
    { name: t("tasks.done"),   value: taskStats.completed },
    { name: t("dashboard.overdue"), value: taskStats.overdue },
  ] : [];

  const barData = performance?.map(p => ({
    name: p.userName.split(" ")[0],
    completed: p.completedTasks,
    total: p.totalTasks,
  })) ?? [];

  const statCards = [
    { label: t("dashboard.total_projects"), value: summary?.totalProjects ?? 0, sub: `${summary?.activeProjects ?? 0} ${t("projects.active")}`, icon: FolderKanban, color: "text-primary", href: "/projects" },
    { label: t("dashboard.total_tasks"),    value: summary?.totalTasks ?? 0,    sub: `${summary?.completedTasks ?? 0} ${t("dashboard.completed")}`, icon: CheckSquare, color: "text-green-600", href: "/tasks" },
    { label: t("dashboard.overdue_tasks"), value: summary?.overdueTasks ?? 0,  sub: t("dashboard.needs_attention"), icon: Clock, color: "text-destructive", href: "/tasks" },
    { label: t("dashboard.team_members"),  value: summary?.totalTeamMembers ?? 0, sub: `${summary?.totalTeams ?? 0} ${t("common.team")}`, icon: Users, color: "text-blue-500", href: "/teams" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("dashboard.title")}</h1>
        <p className="text-muted-foreground mt-1">{t("dashboard.subtitle")}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <Card
            key={card.label}
            className="border-border cursor-pointer hover:shadow-md hover:border-primary/30 transition-all group"
            onClick={() => navigate(card.href)}
            data-testid={`stat-card-${card.label}`}
          >
            <CardContent className="p-6">
              {summaryLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{card.label}</p>
                    <p className="text-3xl font-bold text-foreground mt-1">{card.value}</p>
                    <p className="text-xs text-muted-foreground mt-1">{card.sub}</p>
                  </div>
                  <div className={`p-3 rounded-full bg-muted group-hover:bg-primary/10 transition-colors ${card.color}`}>
                    <card.icon className="h-6 w-6" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Task Status Pie */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <TrendingUp className="h-5 w-5 text-primary" />
              {t("dashboard.tasks_by_status")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={100}
                    dataKey="value"
                    paddingAngle={3}
                  >
                    {pieData.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number, name: string) => [value, name]}
                    contentStyle={{ fontSize: 13 }}
                  />
                  <Legend
                    iconType="circle"
                    iconSize={10}
                    wrapperStyle={{ fontSize: 13, paddingTop: 8 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Team Performance Bar */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Users className="h-5 w-5 text-primary" />
              {t("dashboard.team_performance")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {perfLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={barData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend
                    iconType="circle"
                    iconSize={10}
                    wrapperStyle={{ fontSize: 13 }}
                    formatter={(value) =>
                      value === "completed" ? t("dashboard.completed") : t("dashboard.total")
                    }
                  />
                  <Bar dataKey="completed" name={t("dashboard.completed")} fill="hsl(185,85%,35%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="total"     name={t("dashboard.total")}     fill="hsl(214,32%,85%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Activity Feed */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-foreground">
            <Activity className="h-5 w-5 text-primary" />
            {t("dashboard.recent_activity")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activityLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : activity && activity.length > 0 ? (
            <div className="space-y-3">
              {activity.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border" data-testid={`activity-item-${item.id}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.entityName}</p>
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                  <div className="text-end">
                    {item.userName && <Badge variant="secondary" className="text-xs mb-1">{item.userName}</Badge>}
                    <p className="text-xs text-muted-foreground">{format(new Date(item.createdAt), "dd/MM HH:mm")}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">{t("dashboard.no_activity")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
