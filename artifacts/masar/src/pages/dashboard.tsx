import { useGetDashboardSummary, useGetRecentActivity, useGetTeamPerformance, useGetTaskStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { FolderKanban, CheckSquare, Users, Clock, TrendingUp, Activity } from "lucide-react";
import { format } from "date-fns";

const COLORS = ["hsl(185,85%,35%)", "hsl(220,80%,55%)", "hsl(142,60%,50%)", "hsl(0,75%,60%)"];

export function Dashboard() {
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: activity, isLoading: activityLoading } = useGetRecentActivity();
  const { data: performance, isLoading: perfLoading } = useGetTeamPerformance();
  const { data: taskStats, isLoading: statsLoading } = useGetTaskStats();

  const pieData = taskStats ? [
    { name: "قيد الانتظار", value: taskStats.todo },
    { name: "جاري العمل", value: taskStats.inProgress },
    { name: "مكتمل", value: taskStats.completed },
    { name: "متأخر", value: taskStats.overdue },
  ] : [];

  const barData = performance?.map(p => ({
    name: p.userName.split(" ")[0],
    مكتملة: p.completedTasks,
    إجمالية: p.totalTasks,
    نسبة: Math.round(p.completionRate * 100),
  })) ?? [];

  const statCards = [
    { label: "إجمالي المشاريع", value: summary?.totalProjects ?? 0, sub: `${summary?.activeProjects ?? 0} نشط`, icon: FolderKanban, color: "text-primary" },
    { label: "إجمالي المهام", value: summary?.totalTasks ?? 0, sub: `${summary?.completedTasks ?? 0} مكتمل`, icon: CheckSquare, color: "text-green-600" },
    { label: "مهام متأخرة", value: summary?.overdueTasks ?? 0, sub: "تحتاج انتباه", icon: Clock, color: "text-destructive" },
    { label: "أعضاء الفريق", value: summary?.totalTeamMembers ?? 0, sub: `${summary?.totalTeams ?? 0} فريق`, icon: Users, color: "text-blue-500" },
  ];

  return (
    <div className="space-y-8" dir="rtl">
      <div>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">لوحة التحكم</h1>
        <p className="text-muted-foreground mt-1">نظرة عامة على المشاريع والمهام والأداء</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <Card key={card.label} className="border-border" data-testid={`stat-card-${card.label}`}>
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
                  <div className={`p-3 rounded-full bg-muted ${card.color}`}>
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
              توزيع حالات المهام
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={70} outerRadius={110} dataKey="value" label={({ name, value }) => value > 0 ? `${name}: ${value}` : ""}>
                    {pieData.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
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
              أداء الفريق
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
                  <Legend />
                  <Bar dataKey="مكتملة" fill="hsl(185,85%,35%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="إجمالية" fill="hsl(214,32%,85%)" radius={[4, 4, 0, 0]} />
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
            النشاط الأخير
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
                  <div className="text-left">
                    {item.userName && <Badge variant="secondary" className="text-xs mb-1">{item.userName}</Badge>}
                    <p className="text-xs text-muted-foreground">{format(new Date(item.createdAt), "dd/MM HH:mm")}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">لا يوجد نشاط حديث</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
