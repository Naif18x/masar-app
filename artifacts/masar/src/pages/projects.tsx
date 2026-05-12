import { useState, useEffect } from "react";
import { apiFetch } from "@/contexts/auth-context";
import { useListProjects, useCreateProject, useDeleteProject, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, FolderKanban, Trash2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-context";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  completed: "bg-blue-100 text-blue-800",
  on_hold: "bg-yellow-100 text-yellow-800",
  cancelled: "bg-red-100 text-red-800",
};

const priorityColors: Record<string, string> = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-yellow-100 text-yellow-700",
  high: "bg-orange-100 text-orange-700",
  critical: "bg-red-100 text-red-700",
};

const createProjectSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(["active", "completed", "on_hold", "cancelled"]),
  priority: z.enum(["low", "medium", "high", "critical"]),
  progress: z.coerce.number().min(0).max(100).default(0),
});

type CreateProjectForm = z.infer<typeof createProjectSchema>;

export function Projects() {
  const { t } = useLanguage();
  const { hasPermission, user } = useAuth();
  const isManager = user?.role === "manager";
  const canCreateProjects = hasPermission("create_projects");
  const [myProjectIds, setMyProjectIds] = useState<number[]>([]);
  useEffect(() => {
    apiFetch("/api/projects/my-memberships")
      .then(d => setMyProjectIds(d as number[]))
      .catch(() => setMyProjectIds([]));
  }, []);
  const [open, setOpen] = useState(false);
  const { data: projects, isLoading } = useListProjects();
  const createProject = useCreateProject();
  const deleteProject = useDeleteProject();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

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

  const form = useForm<CreateProjectForm>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { name: "", description: "", status: "active", priority: "medium", progress: 0 },
  });

  const onSubmit = (values: CreateProjectForm) => {
    createProject.mutate(
      { data: { name: values.name, description: values.description ?? null, status: values.status, priority: values.priority, progress: values.progress } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          setOpen(false);
          form.reset();
          toast({ title: t("projects.create_success") });
        },
        onError: () => toast({ title: t("projects.create_error"), variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteProject.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        toast({ title: t("projects.delete_success") });
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("projects.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("projects.subtitle")}</p>
        </div>
        {canCreateProjects && (
          <Button onClick={() => setOpen(true)} data-testid="button-create-project">
            <Plus className="h-4 w-4 me-2" />
            {t("projects.new")}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 w-full" />)}
        </div>
      ) : projects && projects.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((project) => {
            const isOwner = project.managerId === user?.id;
            const hasAccess = isManager || isOwner || myProjectIds.includes(project.id);
            return (
            <Card
              key={project.id}
              className={`border-border transition-shadow ${hasAccess ? "hover:shadow-md" : "opacity-50 grayscale pointer-events-none"}`}
              data-testid={`card-project-${project.id}`}
              title={hasAccess ? undefined : t("projects.locked_member")}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base font-semibold text-foreground leading-tight">{project.name}</CardTitle>
                  <div className="flex gap-1 flex-shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setLocation(`/projects/${project.id}`)} disabled={!hasAccess} data-testid={`button-view-project-${project.id}`}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    {(isManager || isOwner) && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleDelete(project.id)} data-testid={`button-delete-project-${project.id}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[project.status]}`}>{statusLabels[project.status]}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${priorityColors[project.priority]}`}>{priorityLabels[project.priority]}</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {project.description && <p className="text-sm text-muted-foreground line-clamp-2">{project.description}</p>}
                <div>
                  <div className="flex justify-between text-xs text-muted-foreground mb-1">
                    <span>{t("common.progress")}</span>
                    <span>{project.progress}%</span>
                  </div>
                  <Progress value={project.progress} className="h-2" />
                </div>
                {project.endDate && (
                  <p className="text-xs text-muted-foreground">{t("projects.end_date")}: {format(new Date(project.endDate), "dd/MM/yyyy")}</p>
                )}
                {!hasAccess && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">{t("projects.locked_member")}</p>
                )}
              </CardContent>
            </Card>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 text-muted-foreground">
          <FolderKanban className="h-12 w-12 mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">{t("projects.no_projects")}</p>
          <p className="text-sm">{t("projects.no_projects_hint")}</p>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("projects.create_title")}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("projects.name_label")}</FormLabel>
                  <FormControl><Input {...field} placeholder={t("projects.name_placeholder")} data-testid="input-project-name" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("common.description")}</FormLabel>
                  <FormControl><Textarea {...field} placeholder={t("projects.desc_placeholder")} /></FormControl>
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
                        <SelectItem value="active">{t("projects.status_active")}</SelectItem>
                        <SelectItem value="completed">{t("projects.status_completed")}</SelectItem>
                        <SelectItem value="on_hold">{t("projects.status_on_hold")}</SelectItem>
                        <SelectItem value="cancelled">{t("projects.status_cancelled")}</SelectItem>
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
              <FormField control={form.control} name="progress" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("common.progress")} ({field.value}%)</FormLabel>
                  <FormControl><Input type="number" min={0} max={100} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                <Button type="submit" disabled={createProject.isPending} data-testid="button-submit-project">
                  {createProject.isPending ? t("common.creating") : t("common.create")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
