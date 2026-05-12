import { useState } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetProject, useListProjectTasks, useCreateTask, useUpdateProject, useUpdateTask,
  getGetProjectQueryKey, getListProjectTasksQueryKey, getListProjectsQueryKey
} from "@workspace/api-client-react";
import type { Task } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, ArrowLeft, CheckSquare, Plus, Settings2, Link, CheckCircle2, Circle, Send, UserPlus, Users as UsersIcon, X } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { apiFetch } from "@/contexts/auth-context";
import { useEffect } from "react";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-context";
import { useListUsers, useListTeams } from "@workspace/api-client-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";

const taskStatusColors: Record<string, string> = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  overdue: "bg-red-100 text-red-700",
};

const addTaskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]),
  assigneeId: z.string().optional(),
  attachmentUrl: z.string().optional(),
});
type AddTaskForm = z.infer<typeof addTaskSchema>;

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const [, setLocation] = useLocation();
  const { t, lang } = useLanguage();
  const { user, hasPermission } = useAuth();
  const canCreateTasks = hasPermission("create_tasks");
  const isManager = user?.role === "manager";
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [changeStatusOpen, setChangeStatusOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<string>("");

  const [completeDialogTask, setCompleteDialogTask] = useState<Task | null>(null);
  const [proofUrl, setProofUrl] = useState("");
  const [completing, setCompleting] = useState(false);

  type Member = { id: number; name: string; username: string | null; email: string; avatarUrl: string | null };
  const [members, setMembers] = useState<Member[]>([]);
  const [memberDialogOpen, setMemberDialogOpen] = useState(false);
  const [memberToAdd, setMemberToAdd] = useState<string>("");
  const [teamToAdd, setTeamToAdd] = useState<string>("");
  const [addTab, setAddTab] = useState<"user" | "team">("user");

  const loadMembers = () => {
    if (!projectId) return;
    apiFetch(`/api/projects/${projectId}/members`)
      .then((d) => setMembers(d as Member[]))
      .catch(() => setMembers([]));
  };
  useEffect(() => { loadMembers(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [projectId]);

  const handleAddMember = async () => {
    if (!memberToAdd) return;
    try {
      await apiFetch(`/api/projects/${projectId}/members`, {
        method: "POST",
        body: JSON.stringify({ userId: parseInt(memberToAdd, 10) }),
      });
      setMemberToAdd("");
      loadMembers();
      toast({ title: t("common.saved") || "Saved" });
    } catch {
      toast({ title: t("common.error") || "Error", variant: "destructive" });
    }
  };
  const handleAddTeam = async () => {
    if (!teamToAdd) return;
    try {
      await apiFetch(`/api/projects/${projectId}/members/team`, {
        method: "POST",
        body: JSON.stringify({ teamId: parseInt(teamToAdd, 10) }),
      });
      setTeamToAdd("");
      loadMembers();
      toast({ title: t("projects.team_added") || "Team added" });
    } catch {
      toast({ title: t("common.error") || "Error", variant: "destructive" });
    }
  };
  const handleRemoveMember = async (uid: number) => {
    try {
      await apiFetch(`/api/projects/${projectId}/members/${uid}`, { method: "DELETE" });
      loadMembers();
    } catch {
      toast({ title: t("common.error") || "Error", variant: "destructive" });
    }
  };

  const handleProgressChange = (taskId: number, progress: number) => {
    updateTask.mutate(
      { id: taskId, data: { progress } },
      { onSuccess: () => invalidateAll() },
    );
  };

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

  const { data: project, isLoading: projectLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });
  const isProjectOwner = !!project && project.managerId === user?.id;
  const canManageMembers = isManager || isProjectOwner;
  const { data: tasks, isLoading: tasksLoading } = useListProjectTasks(projectId, {
    query: { enabled: !!projectId, queryKey: getListProjectTasksQueryKey(projectId) },
  });
  const { data: users } = useListUsers();
  const { data: teams } = useListTeams();
  const createTask = useCreateTask();
  const updateProject = useUpdateProject();
  const updateTask = useUpdateTask();

  const form = useForm<AddTaskForm>({
    resolver: zodResolver(addTaskSchema),
    defaultValues: { title: "", description: "", priority: "medium", attachmentUrl: "" },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListProjectTasksQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
  };

  const onAddTask = (values: AddTaskForm) => {
    createTask.mutate(
      {
        data: {
          title: values.title,
          description: values.description ?? null,
          status: "todo",
          priority: values.priority,
          projectId,
          assigneeId: values.assigneeId ? parseInt(values.assigneeId, 10) : null,
          attachmentUrl: values.attachmentUrl || null,
        }
      },
      {
        onSuccess: () => {
          invalidateAll();
          setAddTaskOpen(false);
          form.reset();
          toast({ title: t("projects.task_added") });
        },
        onError: () => toast({ title: t("tasks.create_error"), variant: "destructive" }),
      }
    );
  };

  const handleChangeStatus = () => {
    if (!newStatus || !project) return;
    updateProject.mutate(
      { id: projectId, data: { status: newStatus as "active" | "completed" | "on_hold" | "cancelled" } },
      {
        onSuccess: () => {
          invalidateAll();
          setChangeStatusOpen(false);
          toast({ title: t("projects.status_changed") });
        },
      }
    );
  };

  const openCompleteDialog = (task: Task) => {
    setCompleteDialogTask(task);
    setProofUrl(task.attachmentUrl ?? "");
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
          invalidateAll();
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
          invalidateAll();
          toast({ title: t("tasks.undo_complete") });
        },
      }
    );
  };

  const handleSubmitReview = (taskId: number) => {
    updateTask.mutate(
      { id: taskId, data: { reviewStatus: "pending" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProjectTasksQueryKey(projectId) });
          toast({ title: t("tasks.submitted") });
        },
      }
    );
  };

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
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-bold text-foreground tracking-tight truncate">{project.name}</h1>
          <p className="text-muted-foreground mt-1">{t("projects.detail_subtitle")}</p>
        </div>
        {isManager && (
          <Button variant="outline" size="sm" onClick={() => { setNewStatus(project.status); setChangeStatusOpen(true); }}>
            <Settings2 className="h-4 w-4 me-2" />
            {t("projects.change_status")}
          </Button>
        )}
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
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-primary" />
              {t("projects.tasks_title")}
            </CardTitle>
            {canCreateTasks && (
              <Button size="sm" onClick={() => setAddTaskOpen(true)} data-testid="button-add-task">
                <Plus className="h-4 w-4 me-1" />
                {t("projects.add_task")}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {tasksLoading ? (
            <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-14" />)}</div>
          ) : tasks && tasks.length > 0 ? (
            <div className="space-y-2">
              {tasks.map((task) => {
                const assignee = users?.find(u => u.id === task.assigneeId);
                const isCompleted = task.status === "completed";
                const isMyTask = task.assigneeId === user?.id || (task.assigneeIds?.includes(user?.id ?? -1) ?? false);
                const canToggle = isMyTask || isManager;
                const canSubmitReview = isMyTask && isCompleted && (!task.reviewStatus || task.reviewStatus === "rejected");

                return (
                  <div key={task.id} className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/30" data-testid={`task-item-${task.id}`}>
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
                      <p className={`text-sm font-medium ${isCompleted ? "line-through text-muted-foreground" : "text-foreground"}`}>{task.title}</p>
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        {assignee && <span className="text-xs text-muted-foreground">{assignee.name}</span>}
                        {task.dueDate && <span className="text-xs text-muted-foreground">{t("tasks.due_label_short")}: {format(new Date(task.dueDate), "dd/MM/yyyy")}</span>}
                        {task.attachmentUrl && (
                          <a href={task.attachmentUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary flex items-center gap-1 hover:underline">
                            <Link className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      {canToggle && !isCompleted && (
                        <div className="mt-2 flex items-center gap-2">
                          <Slider
                            value={[task.progress ?? 0]}
                            min={0}
                            max={100}
                            step={5}
                            onValueChange={(v) => handleProgressChange(task.id, v[0])}
                            className="w-40"
                            data-testid={`slider-progress-${task.id}`}
                          />
                          <span className="text-xs text-muted-foreground w-10">{task.progress ?? 0}%</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${taskStatusColors[task.status]}`}>
                        {taskStatusLabels[task.status]}
                      </span>
                      {task.reviewStatus && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          task.reviewStatus === "approved" ? "bg-green-100 text-green-800"
                          : task.reviewStatus === "rejected" ? "bg-red-100 text-red-800"
                          : "bg-yellow-100 text-yellow-800"
                        }`}>
                          {task.reviewStatus === "approved" ? t("review.approved")
                            : task.reviewStatus === "rejected" ? t("review.rejected")
                            : t("review.pending")}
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
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">{t("projects.no_tasks")}</p>
          )}
        </CardContent>
      </Card>

      {/* Project Members */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <UsersIcon className="h-5 w-5 text-primary" />
              {t("projects.members_title") || "Project Members"}
            </CardTitle>
            {canManageMembers && (
              <Button size="sm" variant="outline" onClick={() => setMemberDialogOpen(true)} data-testid="button-add-member">
                <UserPlus className="h-4 w-4 me-1" />
                {t("teams.add_member") || "Add Member"}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">{t("projects.no_members") || "No members yet."}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {members.map((m) => {
                const memberTasks = tasks?.filter(tk => tk.assigneeId === m.id) ?? [];
                const total = memberTasks.length;
                const done = memberTasks.filter(tk => tk.status === "completed").length;
                const overdue = memberTasks.filter(tk => tk.status === "overdue").length;
                const status = total === 0 ? (t("tasks.todo") || "Not started")
                  : overdue > 0 ? (t("dashboard.overdue") || "Late")
                  : done === total ? (t("tasks.done") || "Done")
                  : (t("tasks.doing") || "Working");
                return (
                  <div key={m.id} className="flex items-center justify-between p-2 rounded-lg border border-border bg-muted/30">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-medium">{m.name.charAt(0).toUpperCase()}</span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{m.name}</p>
                        <p className="text-xs text-muted-foreground">{status} · {done}/{total}</p>
                      </div>
                    </div>
                    {canManageMembers && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" onClick={() => handleRemoveMember(m.id)} data-testid={`button-remove-member-${m.id}`}>
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Member Dialog */}
      <Dialog open={memberDialogOpen} onOpenChange={setMemberDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("projects.add_member_title")}</DialogTitle>
          </DialogHeader>
          <Tabs value={addTab} onValueChange={(v) => setAddTab(v as "user" | "team")} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="user" data-testid="tab-add-user">{t("projects.add_tab_user")}</TabsTrigger>
              <TabsTrigger value="team" data-testid="tab-add-team">{t("projects.add_tab_team")}</TabsTrigger>
            </TabsList>
            <TabsContent value="user" className="space-y-3 py-2">
              <Select value={memberToAdd} onValueChange={setMemberToAdd}>
                <SelectTrigger><SelectValue placeholder={t("tasks.select_member") || "Select user"} /></SelectTrigger>
                <SelectContent>
                  {users
                    ?.filter(u => !members.some(m => m.id === u.id))
                    .map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </TabsContent>
            <TabsContent value="team" className="space-y-3 py-2">
              <p className="text-xs text-muted-foreground">{t("projects.add_team_hint")}</p>
              <Select value={teamToAdd} onValueChange={setTeamToAdd}>
                <SelectTrigger><SelectValue placeholder={t("teams.select_team")} /></SelectTrigger>
                <SelectContent>
                  {teams?.map(tm => <SelectItem key={tm.id} value={String(tm.id)}>{tm.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </TabsContent>
          </Tabs>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMemberDialogOpen(false)}>{t("common.cancel")}</Button>
            <Button
              onClick={async () => {
                if (addTab === "user") { await handleAddMember(); }
                else { await handleAddTeam(); }
                setMemberDialogOpen(false);
              }}
              disabled={addTab === "user" ? !memberToAdd : !teamToAdd}
              data-testid="button-confirm-add-member"
            >
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mark Complete Dialog */}
      <Dialog open={!!completeDialogTask} onOpenChange={(o) => { if (!o) { setCompleteDialogTask(null); setProofUrl(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("tasks.complete_dialog_title")}</DialogTitle>
            <DialogDescription>{t("tasks.complete_dialog_desc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {completeDialogTask && (
              <div className="p-3 rounded-lg bg-muted/50 border border-border">
                <p className="text-sm font-medium text-foreground">{completeDialogTask.title}</p>
                {completeDialogTask.description && <p className="text-xs text-muted-foreground mt-1">{completeDialogTask.description}</p>}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{t("tasks.proof_url")}</label>
              <Input
                value={proofUrl}
                onChange={e => setProofUrl(e.target.value)}
                placeholder={t("tasks.attachment_hint")}
                data-testid="input-proof-url"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCompleteDialogTask(null); setProofUrl(""); }}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleConfirmComplete} disabled={completing} data-testid="button-confirm-complete">
              <CheckCircle2 className="h-4 w-4 me-1.5" />
              {completing ? t("common.saving") : t("tasks.mark_complete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Task Dialog */}
      <Dialog open={addTaskOpen} onOpenChange={setAddTaskOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("projects.add_task_title")}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onAddTask)} className="space-y-4">
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("tasks.title_label")}</FormLabel>
                  <FormControl><Input {...field} placeholder={t("tasks.title_placeholder")} autoFocus /></FormControl>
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
              </div>
              <FormField control={form.control} name="attachmentUrl" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("tasks.attachment_label")}</FormLabel>
                  <FormControl><Input {...field} placeholder={t("tasks.attachment_hint")} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAddTaskOpen(false)}>{t("common.cancel")}</Button>
                <Button type="submit" disabled={createTask.isPending}>
                  {createTask.isPending ? t("common.creating") : t("common.create")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Change Status Dialog (manager only) */}
      {isManager && (
        <Dialog open={changeStatusOpen} onOpenChange={setChangeStatusOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("projects.change_status")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              {["active", "completed", "on_hold", "cancelled"].map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNewStatus(s)}
                  className={`w-full text-start px-4 py-3 rounded-lg border-2 transition-colors ${
                    newStatus === s ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                  }`}
                >
                  <span className="text-sm font-medium">{statusLabels[s]}</span>
                  {project.status === s && <span className="text-xs text-muted-foreground ms-2">({t("common.status")})</span>}
                </button>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setChangeStatusOpen(false)}>{t("common.cancel")}</Button>
              <Button onClick={handleChangeStatus} disabled={newStatus === project.status || updateProject.isPending}>
                {t("common.save")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
