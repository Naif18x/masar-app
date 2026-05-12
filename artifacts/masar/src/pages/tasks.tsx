import { useState, useRef } from "react";
import {
  useListTasks, useCreateTask, useDeleteTask, useUpdateTask,
  useListUsers, useListProjects, useListTeams,
  getListTasksQueryKey, getListProjectsQueryKey,
} from "@workspace/api-client-react";
import type { Task } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, CheckSquare, Trash2, Send, Link, CheckCircle2, Circle, Upload, Paperclip, X, Loader2 } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { apiFetch } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-context";

const statusColors: Record<string, string> = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  overdue: "bg-red-100 text-red-700",
};
const priorityColors: Record<string, string> = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-yellow-100 text-yellow-700",
  high: "bg-orange-100 text-orange-700",
  critical: "bg-red-100 text-red-700",
};
const reviewColors: Record<string, string> = {
  pending:  "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
};

const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(["todo", "in_progress", "completed", "overdue"]),
  priority: z.enum(["low", "medium", "high", "critical"]),
  projectId: z.string().optional(),
  assignmentMode: z.enum(["one", "multiple", "team"]).default("one"),
  assigneeId: z.string().optional(),
  assigneeIds: z.array(z.string()).optional(),
  teamId: z.string().optional(),
  attachmentUrl: z.string().optional(),
}).superRefine((val, ctx) => {
  if (val.assignmentMode === "multiple" && (!val.assigneeIds || val.assigneeIds.length === 0)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["assigneeIds"], message: "select_at_least_one" });
  }
  if (val.assignmentMode === "team" && !val.teamId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["teamId"], message: "select_team_required" });
  }
});
type TaskForm = z.infer<typeof taskSchema>;

export function Tasks() {
  const { t } = useLanguage();
  const { user, hasPermission } = useAuth();
  const canCreateTasks = hasPermission("create_tasks");
  const isManager = user?.role === "manager";

  const [open, setOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [myTasksOnly, setMyTasksOnly] = useState(!isManager);

  const [completeDialogTask, setCompleteDialogTask] = useState<Task | null>(null);
  const [proofUrl, setProofUrl] = useState("");
  const [completing, setCompleting] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const proofFileInputRef = useRef<HTMLInputElement>(null);

  const handleProofFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploadingProof(true);
    try {
      const { uploadURL, objectPath } = await apiFetch("/api/storage/uploads/request-url", {
        method: "POST",
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "application/octet-stream" }),
      }) as { uploadURL: string; objectPath: string };
      const putRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!putRes.ok) throw new Error(`Upload failed: ${putRes.status}`);
      setProofUrl(objectPath);
      setUploadedFileName(file.name);
      toast({ title: t("tasks.upload_success") || "تم رفع الملف" });
    } catch (err) {
      toast({ title: t("tasks.upload_error") || "فشل رفع الملف", variant: "destructive" });
    } finally {
      setUploadingProof(false);
    }
  };

  const { data: tasks, isLoading } = useListTasks();
  const { data: users } = useListUsers();
  const { data: projects } = useListProjects();
  const { data: teams } = useListTeams();
  const createTask = useCreateTask();
  const deleteTask = useDeleteTask();
  const updateTask = useUpdateTask();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const statusLabels: Record<string, string> = {
    todo: t("tasks.todo"),
    in_progress: t("tasks.doing"),
    completed: t("tasks.done"),
    overdue: t("dashboard.overdue"),
  };
  const priorityLabels: Record<string, string> = {
    low: t("common.priority_low"),
    medium: t("common.priority_medium"),
    high: t("common.priority_high"),
    critical: t("common.priority_critical"),
  };
  const filterLabels: Record<string, string> = {
    all: t("common.all"),
    todo: t("tasks.todo"),
    in_progress: t("tasks.doing"),
    completed: t("tasks.done"),
    overdue: t("dashboard.overdue"),
  };
  const reviewLabels: Record<string, string> = {
    pending: t("review.pending"),
    approved: t("review.approved"),
    rejected: t("review.rejected"),
  };

  const form = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: "", description: "", status: "todo", priority: "medium", attachmentUrl: "", assignmentMode: "one", assigneeIds: [] },
  });
  const assignmentMode = form.watch("assignmentMode");

  const onSubmit = (values: TaskForm) => {
    // Build assignment payload based on selected mode.
    // - "one":      assigneeId only
    // - "multiple": assigneeIds[] (and primary assigneeId = first picked, for backward compat)
    // - "team":     teamId; assigneeId/assigneeIds left empty
    let assigneeId: number | null = null;
    let assigneeIds: number[] | undefined = undefined;
    let teamId: number | null = null;
    if (values.assignmentMode === "one") {
      assigneeId = values.assigneeId ? parseInt(values.assigneeId, 10) : null;
    } else if (values.assignmentMode === "multiple") {
      assigneeIds = (values.assigneeIds ?? []).map(s => parseInt(s, 10)).filter(n => Number.isFinite(n));
      assigneeId = assigneeIds[0] ?? null;
    } else if (values.assignmentMode === "team") {
      teamId = values.teamId ? parseInt(values.teamId, 10) : null;
    }

    createTask.mutate(
      {
        data: {
          title: values.title,
          description: values.description ?? null,
          status: values.status,
          priority: values.priority,
          projectId: values.projectId ? parseInt(values.projectId, 10) : null,
          assigneeId,
          assigneeIds,
          teamId,
          attachmentUrl: values.attachmentUrl || null,
        }
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          setOpen(false);
          form.reset();
          toast({ title: t("tasks.create_success") });
        },
        onError: () => toast({ title: t("tasks.create_error"), variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteTask.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        toast({ title: t("tasks.delete_success") });
      },
    });
  };

  const handleSubmitReview = (taskId: number) => {
    updateTask.mutate(
      { id: taskId, data: { reviewStatus: "pending" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          toast({ title: t("tasks.submitted") });
        },
      }
    );
  };

  const openCompleteDialog = (task: Task) => {
    setCompleteDialogTask(task);
    setProofUrl(task.attachmentUrl ?? "");
    setUploadedFileName(null);
  };

  // Convert a stored attachment value (either a full URL or an objectPath like
  // "/objects/uploads/abc") into a browser-loadable URL.
  const toServingUrl = (val: string | null | undefined): string => {
    if (!val) return "";
    if (val.startsWith("/objects/")) return `/api/storage${val}`;
    return val;
  };

  const handleConfirmComplete = () => {
    if (!completeDialogTask) return;
    setCompleting(true);
    updateTask.mutate(
      {
        id: completeDialogTask.id,
        data: {
          status: "completed",
          ...(proofUrl ? { attachmentUrl: proofUrl } : {}),
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          toast({ title: t("tasks.completed_success") });
          setCompleteDialogTask(null);
          setProofUrl("");
          setCompleting(false);
        },
        onError: () => {
          toast({ title: t("tasks.create_error"), variant: "destructive" });
          setCompleting(false);
        },
      }
    );
  };

  const handleUndoComplete = (taskId: number) => {
    updateTask.mutate(
      { id: taskId, data: { status: "in_progress", reviewStatus: null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          toast({ title: t("tasks.undo_complete") });
        },
      }
    );
  };

  let filteredTasks = tasks ?? [];
  if (myTasksOnly && user) {
    filteredTasks = filteredTasks.filter(t => {
      const ids = (t as any).assigneeIds as number[] | undefined;
      return t.assigneeId === user.id || (Array.isArray(ids) && ids.includes(user.id));
    });
  }
  if (filterStatus !== "all") {
    filteredTasks = filteredTasks.filter(t => t.status === filterStatus);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("tasks.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("tasks.subtitle")}</p>
        </div>
        {canCreateTasks && (
          <Button onClick={() => setOpen(true)} data-testid="button-create-task">
            <Plus className="h-4 w-4 me-2" />
            {t("tasks.new")}
          </Button>
        )}
      </div>

      {/* Filters row */}
      <div className="flex gap-2 flex-wrap items-center">
        {["all", "todo", "in_progress", "completed", "overdue"].map(status => (
          <Button
            key={status}
            variant={filterStatus === status ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterStatus(status)}
            data-testid={`filter-${status}`}
          >
            {filterLabels[status]}
          </Button>
        ))}
        {isManager && (
          <Button
            variant={myTasksOnly ? "secondary" : "outline"}
            size="sm"
            onClick={() => setMyTasksOnly(v => !v)}
            className="ms-auto"
          >
            {myTasksOnly ? t("tasks.my_tasks_only") : t("tasks.all_tasks")}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : filteredTasks.length > 0 ? (
        <div className="space-y-2">
          {filteredTasks.map((task) => {
            const assigneeIds = (task as any).assigneeIds as number[] | undefined;
            const assignees = assigneeIds && assigneeIds.length > 0
              ? assigneeIds.map(id => users?.find(u => u.id === id)).filter(Boolean) as { id: number; name: string }[]
              : (() => { const a = users?.find(u => u.id === task.assigneeId); return a ? [a] : []; })();
            const team = (task as any).teamId ? teams?.find(t => t.id === (task as any).teamId) : null;
            const project = projects?.find(p => p.id === task.projectId);
            const isMyTask = task.assigneeId === user?.id || (assigneeIds?.includes(user?.id ?? -1) ?? false);
            const isCompleted = task.status === "completed";
            const canToggle = isMyTask || isManager;
            const canSubmitReview = isMyTask && isCompleted && (!task.reviewStatus || task.reviewStatus === "rejected");

            return (
              <Card key={task.id} className="border-border" data-testid={`task-card-${task.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    {/* Completion toggle */}
                    <button
                      type="button"
                      className="flex-shrink-0 transition-colors"
                      onClick={() => canToggle && (isCompleted ? handleUndoComplete(task.id) : openCompleteDialog(task))}
                      disabled={!canToggle}
                      title={isCompleted ? t("tasks.undo_complete") : t("tasks.mark_complete")}
                      data-testid={`checkbox-complete-${task.id}`}
                    >
                      {isCompleted
                        ? <CheckCircle2 className="h-5 w-5 text-green-500" />
                        : <Circle className="h-5 w-5 text-muted-foreground/40 hover:text-primary transition-colors" />
                      }
                    </button>

                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold ${isCompleted ? "line-through text-muted-foreground" : "text-foreground"}`}>{task.title}</p>
                      {task.description && <p className="text-xs text-muted-foreground mt-0.5 truncate">{task.description}</p>}
                      {!isCompleted && canToggle && (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="text-xs text-muted-foreground w-16 flex-shrink-0">{t("tasks.progress_label")}</span>
                          <Slider
                            min={0} max={100} step={5}
                            defaultValue={[task.progress ?? 0]}
                            onValueCommit={(v) => {
                              const p = Math.max(0, Math.min(100, v[0] ?? 0));
                              if (p === (task.progress ?? 0)) return;
                              updateTask.mutate(
                                { id: task.id, data: { progress: p } },
                                { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() }) },
                              );
                            }}
                            className="flex-1 max-w-[180px]"
                            data-testid={`slider-progress-${task.id}`}
                          />
                          <span className="text-xs font-medium w-10 text-end">{task.progress ?? 0}%</span>
                        </div>
                      )}
                      <div className="flex items-center gap-3 mt-2 flex-wrap">
                        {project && <span className="text-xs text-muted-foreground">{t("tasks.project_label")}: {project.name}</span>}
                        {team && <span className="text-xs text-muted-foreground">{t("tasks.team_label") || (t("teams.title") + ":")} {team.name}</span>}
                        {assignees.length > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {t("tasks.assignee_label")}: {assignees.map(a => a.name).join("، ")}
                          </span>
                        )}
                        {task.dueDate && <span className="text-xs text-muted-foreground">{t("tasks.due_label")}: {format(new Date(task.dueDate), "dd/MM/yyyy")}</span>}
                        {task.attachmentUrl && (
                          <a href={toServingUrl(task.attachmentUrl)} target="_blank" rel="noopener noreferrer" className="text-xs text-primary flex items-center gap-1 hover:underline">
                            <Link className="h-3 w-3" />
                            {t("tasks.attachment_label").replace(" (اختياري)", "").replace(" (optional)", "")}
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[task.status]}`}>{statusLabels[task.status]}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${priorityColors[task.priority]}`}>{priorityLabels[task.priority]}</span>
                      {task.reviewStatus && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${reviewColors[task.reviewStatus]}`}>
                          {reviewLabels[task.reviewStatus]}
                        </span>
                      )}
                      {canSubmitReview && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs text-primary border-primary/40"
                          onClick={() => handleSubmitReview(task.id)}
                          data-testid={`button-submit-review-${task.id}`}
                        >
                          <Send className="h-3 w-3 me-1" />
                          {t("tasks.submit_review")}
                        </Button>
                      )}
                      {isManager && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(task.id)} data-testid={`button-delete-task-${task.id}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 text-muted-foreground">
          <CheckSquare className="h-12 w-12 mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">{t("tasks.no_tasks")}</p>
        </div>
      )}

      {/* Mark Complete Dialog */}
      <Dialog open={!!completeDialogTask} onOpenChange={(o) => { if (!o) { setCompleteDialogTask(null); setProofUrl(""); setUploadedFileName(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("tasks.complete_dialog_title")}</DialogTitle>
            <DialogDescription>{t("tasks.complete_dialog_desc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {completeDialogTask && (
              <div className="p-3 rounded-lg bg-muted/50 border border-border">
                <p className="text-sm font-medium text-foreground">{completeDialogTask.title}</p>
                {completeDialogTask.description && <p className="text-xs text-muted-foreground mt-1">{completeDialogTask.description}</p>}
              </div>
            )}

            {/* File upload */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{t("tasks.upload_file") || "رفع ملف"}</label>
              <input
                ref={proofFileInputRef}
                type="file"
                className="hidden"
                onChange={handleProofFileSelected}
                data-testid="input-proof-file"
              />
              {proofUrl && proofUrl.startsWith("/objects/") ? (
                <div className="flex items-center gap-2 p-2 rounded-lg border border-border bg-muted/30">
                  <Paperclip className="h-4 w-4 text-primary flex-shrink-0" />
                  <span className="text-xs text-foreground truncate flex-1">{uploadedFileName || (t("tasks.uploaded_file") || "ملف مرفوع")}</span>
                  <a
                    href={toServingUrl(proofUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline"
                  >
                    {t("common.view") || "عرض"}
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => { setProofUrl(""); setUploadedFileName(null); }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2"
                  onClick={() => proofFileInputRef.current?.click()}
                  disabled={uploadingProof}
                  data-testid="button-upload-proof"
                >
                  {uploadingProof
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> {t("common.uploading") || "جارٍ الرفع..."}</>
                    : <><Upload className="h-4 w-4" /> {t("tasks.choose_file") || "اختر ملفًا"}</>
                  }
                </Button>
              )}
            </div>

            {/* OR separator */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">{t("common.or") || "أو"}</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* URL input */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{t("tasks.proof_url")}</label>
              <Input
                value={proofUrl && !proofUrl.startsWith("/objects/") ? proofUrl : ""}
                onChange={e => { setProofUrl(e.target.value); setUploadedFileName(null); }}
                placeholder={t("tasks.attachment_hint")}
                disabled={!!(proofUrl && proofUrl.startsWith("/objects/"))}
                data-testid="input-proof-url"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCompleteDialogTask(null); setProofUrl(""); setUploadedFileName(null); }}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleConfirmComplete}
              disabled={completing || uploadingProof}
              data-testid="button-confirm-complete"
            >
              <CheckCircle2 className="h-4 w-4 me-1.5" />
              {completing ? t("common.saving") : t("tasks.mark_complete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Task Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("tasks.create_title")}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("tasks.title_label")}</FormLabel>
                  <FormControl><Input {...field} placeholder={t("tasks.title_placeholder")} data-testid="input-task-title" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("common.description")}</FormLabel>
                  <FormControl><Textarea {...field} placeholder={t("tasks.desc_placeholder")} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="status" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("common.status")}</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="todo">{t("tasks.todo")}</SelectItem>
                        <SelectItem value="in_progress">{t("tasks.doing")}</SelectItem>
                        <SelectItem value="completed">{t("tasks.done")}</SelectItem>
                        <SelectItem value="overdue">{t("dashboard.overdue")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="priority" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("common.priority")}</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="low">{t("common.priority_low")}</SelectItem>
                        <SelectItem value="medium">{t("common.priority_medium")}</SelectItem>
                        <SelectItem value="high">{t("common.priority_high")}</SelectItem>
                        <SelectItem value="critical">{t("common.priority_critical")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="projectId" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("tasks.project_label")}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder={t("tasks.select_project")} /></SelectTrigger></FormControl>
                    <SelectContent>
                      {projects?.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Assignment mode: one / multiple / team */}
              <FormField control={form.control} name="assignmentMode" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("tasks.assign_mode_label")}</FormLabel>
                  <div className="grid grid-cols-3 gap-2">
                    {(["one", "multiple", "team"] as const).map(m => (
                      <Button
                        key={m}
                        type="button"
                        variant={field.value === m ? "default" : "outline"}
                        size="sm"
                        onClick={() => field.onChange(m)}
                        data-testid={`assign-mode-${m}`}
                      >
                        {t(`tasks.assign_mode_${m}`)}
                      </Button>
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )} />

              {assignmentMode === "one" && (
                <FormField control={form.control} name="assigneeId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("tasks.assignee_label")}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder={t("tasks.select_member")} /></SelectTrigger></FormControl>
                      <SelectContent>
                        {users?.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              )}

              {assignmentMode === "multiple" && (
                <FormField control={form.control} name="assigneeIds" render={({ field }) => {
                  const selected = new Set<string>(field.value ?? []);
                  const toggle = (id: string) => {
                    const next = new Set(selected);
                    if (next.has(id)) next.delete(id); else next.add(id);
                    field.onChange(Array.from(next));
                  };
                  return (
                    <FormItem>
                      <FormLabel>{t("tasks.assignees_label")}</FormLabel>
                      <div className="border rounded-md p-2 max-h-48 overflow-y-auto space-y-1" data-testid="assignees-list">
                        {users && users.length > 0 ? users.map(u => {
                          const id = String(u.id);
                          const checked = selected.has(id);
                          return (
                            <label
                              key={u.id}
                              className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer hover:bg-muted/50 ${checked ? "bg-primary/10" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggle(id)}
                                data-testid={`assignee-checkbox-${u.id}`}
                              />
                              <span className="text-sm">{u.name}</span>
                            </label>
                          );
                        }) : (
                          <p className="text-xs text-muted-foreground p-2">{t("tasks.no_members")}</p>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{selected.size} {t("tasks.selected")}</p>
                      <FormMessage />
                    </FormItem>
                  );
                }} />
              )}

              {assignmentMode === "team" && (
                <FormField control={form.control} name="teamId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("tasks.team_label")}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder={t("tasks.select_team")} /></SelectTrigger></FormControl>
                      <SelectContent>
                        {teams?.map(team => <SelectItem key={team.id} value={String(team.id)}>{team.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              )}
              <FormField control={form.control} name="attachmentUrl" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("tasks.attachment_label")}</FormLabel>
                  <FormControl><Input {...field} placeholder={t("tasks.attachment_hint")} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                <Button type="submit" disabled={createTask.isPending} data-testid="button-submit-task">
                  {createTask.isPending ? t("common.creating") : t("common.create")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
