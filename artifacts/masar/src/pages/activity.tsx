import { useMemo, useState, useEffect } from "react";
import { Link } from "wouter";
import {
  useListTasks,
  useListProjects,
  useListNotifications,
  useMarkNotificationRead,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CheckSquare,
  FolderKanban,
  Bell,
  CalendarClock,
  CircleDot,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { ar as arLocale } from "date-fns/locale";

const statusBadge: Record<string, string> = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  review: "bg-amber-100 text-amber-700",
  completed: "bg-emerald-100 text-emerald-700",
  active: "bg-blue-100 text-blue-700",
  on_hold: "bg-amber-100 text-amber-700",
};
const priorityBadge: Record<string, string> = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-blue-100 text-blue-700",
  high: "bg-amber-100 text-amber-700",
  urgent: "bg-red-100 text-red-700",
};

export function Activity() {
  const { t, lang, dir } = useLanguage();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const dateLocale = lang === "ar" ? arLocale : undefined;

  const { data: tasks, isLoading: tasksLoading } = useListTasks();
  const { data: projects, isLoading: projectsLoading } = useListProjects();
  const { data: notifications, isLoading: notifsLoading } = useListNotifications();
  const markRead = useMarkNotificationRead();

  const [myProjectIds, setMyProjectIds] = useState<number[]>([]);
  useEffect(() => {
    apiFetch("/api/projects/my-memberships")
      .then((d) => setMyProjectIds(d as number[]))
      .catch(() => setMyProjectIds([]));
  }, []);

  const myTasks = useMemo(
    () =>
      (tasks ?? []).filter(
        (tk) => tk.assigneeId === user?.id || (tk.assigneeIds ?? []).includes(user?.id ?? -1),
      ),
    [tasks, user?.id],
  );
  const myProjects = useMemo(
    () =>
      (projects ?? []).filter(
        (p) => p.managerId === user?.id || myProjectIds.includes(p.id),
      ),
    [projects, myProjectIds, user?.id],
  );

  const now = Date.now();
  const overdue = myTasks.filter(
    (tk) => tk.status !== "completed" && tk.dueDate && new Date(tk.dueDate).getTime() < now,
  );
  const dueSoon = myTasks.filter((tk) => {
    if (tk.status === "completed" || !tk.dueDate) return false;
    const diff = new Date(tk.dueDate).getTime() - now;
    return diff >= 0 && diff <= 1000 * 60 * 60 * 24 * 3;
  });
  const completedCount = myTasks.filter((tk) => tk.status === "completed").length;
  const inProgressCount = myTasks.filter((tk) => tk.status === "in_progress").length;

  const handleMarkRead = (id: number) => {
    markRead.mutate(
      { id },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() }) },
    );
  };

  const stat = (
    label: string,
    value: number | string,
    Icon: typeof CheckSquare,
    tone: string,
    href: string,
    testId: string,
  ) => (
    <Link href={href}>
      <Card className="border-border cursor-pointer hover:shadow-md hover:border-primary/40 transition-all" data-testid={testId}>
        <CardContent className="p-4 flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${tone}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-xl font-semibold text-foreground">{value}</p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="text-activity-title">{t("activity.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("activity.subtitle")}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stat(t("activity.stat_my_tasks"), myTasks.length, CheckSquare, "bg-blue-100 text-blue-700", "/tasks", "stat-my-tasks")}
        {stat(t("activity.stat_in_progress"), inProgressCount, CircleDot, "bg-amber-100 text-amber-700", "/tasks", "stat-in-progress")}
        {stat(t("activity.stat_overdue"), overdue.length, AlertCircle, "bg-red-100 text-red-700", "/tasks", "stat-overdue")}
        {stat(t("activity.stat_completed"), completedCount, CheckCircle2, "bg-emerald-100 text-emerald-700", "/tasks", "stat-completed")}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link href="/tasks">
          <Button variant="outline" className="w-full justify-start gap-2" data-testid="quick-tasks">
            <CheckSquare className="h-4 w-4" /> {t("activity.tab_tasks")}
          </Button>
        </Link>
        <Link href="/projects">
          <Button variant="outline" className="w-full justify-start gap-2" data-testid="quick-projects">
            <FolderKanban className="h-4 w-4" /> {t("activity.tab_projects")}
          </Button>
        </Link>
        <Link href="/notifications">
          <Button variant="outline" className="w-full justify-start gap-2" data-testid="quick-feed">
            <Bell className="h-4 w-4" /> {t("activity.tab_feed")}
          </Button>
        </Link>
      </div>

      <Tabs defaultValue="tasks" dir={dir} className="w-full">
        <TabsList className="grid grid-cols-3 w-full max-w-md mx-auto">
          <TabsTrigger value="tasks" data-testid="tab-tasks" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm font-medium">{t("activity.tab_tasks")}</TabsTrigger>
          <TabsTrigger value="projects" data-testid="tab-projects" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm font-medium">{t("activity.tab_projects")}</TabsTrigger>
          <TabsTrigger value="feed" data-testid="tab-feed" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm font-medium">{t("activity.tab_feed")}</TabsTrigger>
        </TabsList>

        {/* TASKS TAB */}
        <TabsContent value="tasks" className="space-y-4 mt-4">
          {dueSoon.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-amber-800">
                  <Clock className="h-4 w-4" /> {t("activity.due_soon")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {dueSoon.map((tk) => (
                  <div key={tk.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium truncate">{tk.title}</span>
                    <span className="text-xs text-amber-800 whitespace-nowrap">
                      {tk.dueDate && format(new Date(tk.dueDate), "dd/MM/yyyy")}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {tasksLoading ? (
            <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : myTasks.length === 0 ? (
            <EmptyState icon={CheckSquare} text={t("activity.empty_tasks")} />
          ) : (
            <div className="space-y-2">
              {myTasks.map((tk) => {
                const isOverdue =
                  tk.status !== "completed" && tk.dueDate && new Date(tk.dueDate).getTime() < now;
                return (
                  <Card key={tk.id} className="border-border" data-testid={`activity-task-${tk.id}`}>
                    <CardContent className="p-4 flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className={`text-sm font-semibold ${tk.status === "completed" ? "line-through text-muted-foreground" : "text-foreground"}`}>
                            {tk.title}
                          </p>
                          <Badge className={`${statusBadge[tk.status] ?? "bg-slate-100"} text-xs`}>{t(`tasks.status_${tk.status}`) || tk.status}</Badge>
                          {tk.priority && (
                            <Badge variant="outline" className={`${priorityBadge[tk.priority]} text-xs border-0`}>
                              {t(`tasks.priority_${tk.priority}`) || tk.priority}
                            </Badge>
                          )}
                          {isOverdue && (
                            <Badge className="bg-red-100 text-red-700 text-xs">{t("activity.overdue_chip")}</Badge>
                          )}
                        </div>
                        {tk.description && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">{tk.description}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          {tk.dueDate && (
                            <span className="flex items-center gap-1">
                              <CalendarClock className="h-3.5 w-3.5" />
                              {format(new Date(tk.dueDate), "dd/MM/yyyy")}
                            </span>
                          )}
                          {typeof tk.progress === "number" && (
                            <span className="flex items-center gap-2">
                              <Progress value={tk.progress} className="h-1.5 w-24" />
                              <span>{tk.progress}%</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <Link href="/tasks">
                        <Button variant="default" size="default" className="gap-1.5 shadow-sm" data-testid={`activity-task-open-${tk.id}`}>
                          {t("activity.open")} <ArrowRight className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* PROJECTS TAB */}
        <TabsContent value="projects" className="space-y-2 mt-4">
          {projectsLoading ? (
            <div className="space-y-2">{[1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
          ) : myProjects.length === 0 ? (
            <EmptyState icon={FolderKanban} text={t("activity.empty_projects")} />
          ) : (
            myProjects.map((p) => (
              <Card key={p.id} className="border-border" data-testid={`activity-project-${p.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-foreground">{p.name}</p>
                        <Badge className={`${statusBadge[p.status] ?? "bg-slate-100"} text-xs`}>
                          {t(`projects.status_${p.status}`) || p.status}
                        </Badge>
                        <Badge variant="outline" className={`${priorityBadge[p.priority]} text-xs border-0`}>
                          {t(`tasks.priority_${p.priority}`) || p.priority}
                        </Badge>
                      </div>
                      {p.description && (
                        <p className="text-xs text-muted-foreground mt-1 truncate">{p.description}</p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        {p.endDate && (
                          <span className="flex items-center gap-1">
                            <CalendarClock className="h-3.5 w-3.5" />
                            {format(new Date(p.endDate), "dd/MM/yyyy")}
                          </span>
                        )}
                        <span className="flex items-center gap-2">
                          <Progress value={p.progress} className="h-1.5 w-24" />
                          <span>{p.progress}%</span>
                        </span>
                      </div>
                    </div>
                    <Link href={`/projects/${p.id}`}>
                      <Button variant="default" size="default" className="gap-1.5 shadow-sm" data-testid={`activity-project-open-${p.id}`}>
                        {t("activity.open")} <ArrowRight className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* FEED TAB */}
        <TabsContent value="feed" className="space-y-2 mt-4">
          {notifsLoading ? (
            <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : (notifications ?? []).length === 0 ? (
            <EmptyState icon={Bell} text={t("activity.empty_feed")} />
          ) : (
            (notifications ?? []).slice(0, 30).map((n) => (
              <Card
                key={n.id}
                className={`border-border ${n.isRead ? "opacity-70" : ""}`}
                data-testid={`activity-notif-${n.id}`}
              >
                <CardContent className="p-3 flex items-start gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${n.isRead ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}>
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{n.title}</p>
                    {n.message && <p className="text-xs text-muted-foreground mt-0.5">{n.message}</p>}
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {n.createdAt && formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale: dateLocale })}
                    </p>
                  </div>
                  {!n.isRead && (
                    <Button variant="ghost" size="sm" onClick={() => handleMarkRead(n.id)} data-testid={`activity-notif-read-${n.id}`}>
                      {t("activity.mark_read")}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EmptyState({ icon: Icon, text }: { icon: typeof CheckSquare; text: string }) {
  return (
    <div className="text-center py-16 text-muted-foreground">
      <Icon className="h-10 w-10 mx-auto mb-2 opacity-40" />
      <p className="text-sm">{text}</p>
    </div>
  );
}
