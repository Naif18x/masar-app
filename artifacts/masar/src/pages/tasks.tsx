import { useState } from "react";
import { useListTasks, useCreateTask, useDeleteTask, useListUsers, useListProjects, getListTasksQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, CheckSquare, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/language-context";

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

const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(["todo", "in_progress", "completed", "overdue"]),
  priority: z.enum(["low", "medium", "high", "critical"]),
  projectId: z.string().optional(),
  assigneeId: z.string().optional(),
});

type TaskForm = z.infer<typeof taskSchema>;

export function Tasks() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const { data: tasks, isLoading } = useListTasks();
  const { data: users } = useListUsers();
  const { data: projects } = useListProjects();
  const createTask = useCreateTask();
  const deleteTask = useDeleteTask();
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

  const form = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: "", description: "", status: "todo", priority: "medium" },
  });

  const onSubmit = (values: TaskForm) => {
    createTask.mutate(
      {
        data: {
          title: values.title,
          description: values.description ?? null,
          status: values.status,
          priority: values.priority,
          projectId: values.projectId ? parseInt(values.projectId, 10) : null,
          assigneeId: values.assigneeId ? parseInt(values.assigneeId, 10) : null,
        }
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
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
        toast({ title: t("tasks.delete_success") });
      },
    });
  };

  const filteredTasks = filterStatus === "all" ? tasks : tasks?.filter(t => t.status === filterStatus);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("tasks.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("tasks.subtitle")}</p>
        </div>
        <Button onClick={() => setOpen(true)} data-testid="button-create-task">
          <Plus className="h-4 w-4 me-2" />
          {t("tasks.new")}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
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
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : filteredTasks && filteredTasks.length > 0 ? (
        <div className="space-y-2">
          {filteredTasks.map((task) => {
            const assignee = users?.find(u => u.id === task.assigneeId);
            const project = projects?.find(p => p.id === task.projectId);
            return (
              <Card key={task.id} className="border-border" data-testid={`task-card-${task.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground">{task.title}</p>
                      {task.description && <p className="text-xs text-muted-foreground mt-0.5 truncate">{task.description}</p>}
                      <div className="flex items-center gap-3 mt-2 flex-wrap">
                        {project && <span className="text-xs text-muted-foreground">{t("tasks.project_label")}: {project.name}</span>}
                        {assignee && <span className="text-xs text-muted-foreground">{t("tasks.assignee_label")}: {assignee.name}</span>}
                        {task.dueDate && <span className="text-xs text-muted-foreground">{t("tasks.due_label")}: {format(new Date(task.dueDate), "dd/MM/yyyy")}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[task.status]}`}>{statusLabels[task.status]}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${priorityColors[task.priority]}`}>{priorityLabels[task.priority]}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(task.id)} data-testid={`button-delete-task-${task.id}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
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
              <div className="grid grid-cols-2 gap-4">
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
