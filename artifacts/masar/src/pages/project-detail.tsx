import { useParams, useLocation } from "wouter";
import { useGetProject, useListProjectTasks, getGetProjectQueryKey, getListProjectTasksQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, ArrowLeft, CheckSquare } from "lucide-react";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/language-context";

const taskStatusColors: Record<string, string> = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  overdue: "bg-red-100 text-red-700",
};

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const [, setLocation] = useLocation();
  const { t, lang } = useLanguage();

  const statusLabels: Record<string, string> = {
    active: t("projects.status_active"),
    completed: t("projects.status_completed"),
    on_hold: t("projects.status_on_hold"),
    cancelled: t("projects.status_cancelled"),
  };
  const priorityLabels: Record<string, string> = {
    low: t("common.priority_low"),
    medium: t("common.priority_medium"),
    high: t("common.priority_high"),
    critical: t("common.priority_critical"),
  };
  const taskStatusLabels: Record<string, string> = {
    todo: t("tasks.todo"),
    in_progress: t("tasks.doing"),
    completed: t("tasks.done"),
    overdue: t("dashboard.overdue"),
  };

  const { data: project, isLoading: projectLoading } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const { data: tasks, isLoading: tasksLoading } = useListProjectTasks(projectId, { query: { enabled: !!projectId, queryKey: getListProjectTasksQueryKey(projectId) } });

  if (projectLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-60 w-full" />
      </div>
    );
  }

  if (!project) {
    return <div className="text-center py-20 text-muted-foreground">{t("projects.not_found")}</div>;
  }

  const BackIcon = lang === "ar" ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/projects")}>
          <BackIcon className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">{project.name}</h1>
          <p className="text-muted-foreground mt-1">{t("projects.detail_subtitle")}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("projects.info_title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">{t("common.status")}</p>
              <Badge className="mt-1">{statusLabels[project.status]}</Badge>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t("common.priority")}</p>
              <Badge variant="outline" className="mt-1">{priorityLabels[project.priority]}</Badge>
            </div>
            {project.startDate && (
              <div>
                <p className="text-xs text-muted-foreground">{t("projects.start_date")}</p>
                <p className="text-sm font-medium mt-1">{format(new Date(project.startDate), "dd/MM/yyyy")}</p>
              </div>
            )}
            {project.endDate && (
              <div>
                <p className="text-xs text-muted-foreground">{t("projects.end_date")}</p>
                <p className="text-sm font-medium mt-1">{format(new Date(project.endDate), "dd/MM/yyyy")}</p>
              </div>
            )}
          </div>

          {project.description && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">{t("common.description")}</p>
              <p className="text-sm text-foreground">{project.description}</p>
            </div>
          )}

          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-muted-foreground">{t("common.progress")}</span>
              <span className="font-semibold">{project.progress}%</span>
            </div>
            <Progress value={project.progress} className="h-3" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-primary" />
            {t("projects.tasks_title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tasksLoading ? (
            <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-14" />)}</div>
          ) : tasks && tasks.length > 0 ? (
            <div className="space-y-2">
              {tasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30" data-testid={`task-item-${task.id}`}>
                  <div>
                    <p className="text-sm font-medium text-foreground">{task.title}</p>
                    {task.dueDate && <p className="text-xs text-muted-foreground">{t("tasks.due_label_short")}: {format(new Date(task.dueDate), "dd/MM/yyyy")}</p>}
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${taskStatusColors[task.status]}`}>
                    {taskStatusLabels[task.status]}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">{t("projects.no_tasks")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
