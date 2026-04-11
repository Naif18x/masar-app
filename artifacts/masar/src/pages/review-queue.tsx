import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useListUsers, useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import type { Task } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ClipboardCheck, CheckCircle, XCircle, Clock, Link } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/language-context";
import { apiFetch } from "@/contexts/auth-context";

const REVIEW_TASKS_KEY = ["tasks", "reviewQueue"] as const;

const reviewColors: Record<string, string> = {
  pending:  "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
};

export function ReviewQueue() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filterMode, setFilterMode] = useState<"all" | "pending">("pending");
  const [reviewing, setReviewing] = useState<number | null>(null);

  const { data: allTasks, isLoading } = useQuery({
    queryKey: REVIEW_TASKS_KEY,
    queryFn: () => apiFetch("/api/tasks?reviewQueue=true") as Promise<Task[]>,
  });
  const { data: users } = useListUsers();
  const { data: projects } = useListProjects();

  const tasks = filterMode === "pending"
    ? allTasks?.filter(t => !t.reviewStatus || t.reviewStatus === "pending")
    : allTasks;

  const handleReview = async (taskId: number, reviewStatus: "approved" | "rejected") => {
    setReviewing(taskId);
    try {
      await apiFetch(`/api/tasks/${taskId}/review`, {
        method: "POST",
        body: JSON.stringify({ reviewStatus }),
      });
      queryClient.invalidateQueries({ queryKey: REVIEW_TASKS_KEY });
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      toast({
        title: reviewStatus === "approved" ? t("review.approve_success") : t("review.reject_success"),
      });
    } catch {
      toast({ title: t("tasks.create_error"), variant: "destructive" });
    } finally {
      setReviewing(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("review.title")}</h1>
        <p className="text-muted-foreground mt-1">{t("review.subtitle")}</p>
      </div>

      {/* Filter toggle */}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant={filterMode === "pending" ? "default" : "outline"}
          onClick={() => setFilterMode("pending")}
        >
          <Clock className="h-3.5 w-3.5 me-1.5" />
          {t("review.only_pending")}
        </Button>
        <Button
          size="sm"
          variant={filterMode === "all" ? "default" : "outline"}
          onClick={() => setFilterMode("all")}
        >
          <ClipboardCheck className="h-3.5 w-3.5 me-1.5" />
          {t("review.all_tasks")}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-28 w-full" />)}</div>
      ) : tasks && tasks.length > 0 ? (
        <div className="space-y-3">
          {tasks.map((task) => {
            const assignee = users?.find(u => u.id === task.assigneeId);
            const project = projects?.find(p => p.id === task.projectId);
            const isPending = !task.reviewStatus || task.reviewStatus === "pending";
            const isProcessing = reviewing === task.id;

            return (
              <Card key={task.id} className="border-border" data-testid={`review-task-${task.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="text-sm font-semibold text-foreground">{task.title}</p>
                        {task.reviewStatus && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${reviewColors[task.reviewStatus]}`}>
                            {task.reviewStatus === "approved" ? t("review.approved")
                              : task.reviewStatus === "rejected" ? t("review.rejected")
                              : t("review.pending")}
                          </span>
                        )}
                        {!task.reviewStatus && (
                          <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-yellow-100 text-yellow-800">
                            {t("review.pending")}
                          </span>
                        )}
                      </div>
                      {task.description && <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{task.description}</p>}
                      <div className="flex items-center gap-4 flex-wrap">
                        {assignee && (
                          <span className="text-xs text-muted-foreground">
                            {t("review.assignee")}: <span className="font-medium text-foreground">{assignee.name}</span>
                          </span>
                        )}
                        {project && (
                          <span className="text-xs text-muted-foreground">
                            {t("review.project")}: <span className="font-medium text-foreground">{project.name}</span>
                          </span>
                        )}
                        {task.dueDate && (
                          <span className="text-xs text-muted-foreground">
                            {t("tasks.due_label")}: {format(new Date(task.dueDate), "dd/MM/yyyy")}
                          </span>
                        )}
                        {task.attachmentUrl && (
                          <a
                            href={task.attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary flex items-center gap-1 hover:underline"
                          >
                            <Link className="h-3 w-3" />
                            {t("tasks.attachment_label").replace(" (اختياري)", "").replace(" (optional)", "")}
                          </a>
                        )}
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex gap-2 flex-shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-green-700 border-green-300 hover:bg-green-50"
                          onClick={() => handleReview(task.id, "approved")}
                          disabled={isProcessing}
                          data-testid={`button-approve-${task.id}`}
                        >
                          <CheckCircle className="h-3.5 w-3.5 me-1" />
                          {t("review.approve")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive border-destructive/30 hover:bg-destructive/5"
                          onClick={() => handleReview(task.id, "rejected")}
                          disabled={isProcessing}
                          data-testid={`button-reject-${task.id}`}
                        >
                          <XCircle className="h-3.5 w-3.5 me-1" />
                          {t("review.reject")}
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 text-muted-foreground">
          <ClipboardCheck className="h-12 w-12 mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">{t("review.no_tasks")}</p>
        </div>
      )}
    </div>
  );
}
