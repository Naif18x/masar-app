import { useState } from "react";
import { useListTeams, useCreateTeam, useDeleteTeam, useListUsers, useUpdateUser, getListTeamsQueryKey, getListUsersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Plus, Users, Trash2, Lock, UserPlus, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useLanguage } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-context";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const teamSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

type TeamForm = z.infer<typeof teamSchema>;

export function Teams() {
  const { t } = useLanguage();
  const { hasPermission } = useAuth();
  const canManage = hasPermission("manage_teams");
  const [open, setOpen] = useState(false);
  const [managingTeamId, setManagingTeamId] = useState<number | null>(null);
  const [addingUserId, setAddingUserId] = useState<string>("none");

  const { data: teams, isLoading } = useListTeams();
  const { data: users } = useListUsers();
  const createTeam = useCreateTeam();
  const deleteTeam = useDeleteTeam();
  const updateUser = useUpdateUser();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<TeamForm>({
    resolver: zodResolver(teamSchema),
    defaultValues: { name: "", description: "" },
  });

  const onSubmit = (values: TeamForm) => {
    createTeam.mutate(
      { data: { name: values.name, description: values.description ?? null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() });
          setOpen(false);
          form.reset();
          toast({ title: t("teams.create_success") });
        },
        onError: () => toast({ title: t("teams.create_error"), variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: number) => {
    if (!canManage) return;
    deleteTeam.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() });
        toast({ title: t("teams.delete_success") });
      },
    });
  };

  const getTeamMembers = (teamId: number) => users?.filter(u => u.teamId === teamId) ?? [];

  const managingTeam = managingTeamId != null ? teams?.find(t => t.id === managingTeamId) : null;
  const managingTeamMembers = managingTeamId != null ? getTeamMembers(managingTeamId) : [];
  const usersNotInTeam = users?.filter(u => u.teamId !== managingTeamId) ?? [];

  const handleAddMember = () => {
    if (!addingUserId || addingUserId === "none" || managingTeamId == null) return;
    updateUser.mutate(
      { id: parseInt(addingUserId), data: { teamId: managingTeamId } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() });
          setAddingUserId("none");
          toast({ title: t("teams.member_added") });
        },
      }
    );
  };

  const handleRemoveMember = (userId: number) => {
    updateUser.mutate(
      { id: userId, data: { teamId: null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() });
          toast({ title: t("teams.member_removed") });
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("teams.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("teams.subtitle")}</p>
        </div>
        {canManage ? (
          <Button onClick={() => setOpen(true)} data-testid="button-create-team">
            <Plus className="h-4 w-4 me-2" />
            {t("teams.new")}
          </Button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button disabled variant="outline" className="opacity-60">
                  <Lock className="h-4 w-4 me-2" />
                  {t("teams.new")}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>{t("common.no_permission")}</TooltipContent>
          </Tooltip>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 w-full" />)}
        </div>
      ) : teams && teams.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {teams.map((team) => {
            const members = getTeamMembers(team.id);
            return (
              <Card key={team.id} className="border-border hover:shadow-md transition-shadow" data-testid={`card-team-${team.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base font-semibold">{team.name}</CardTitle>
                    <div className="flex gap-1">
                      {canManage && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground"
                              onClick={() => { setManagingTeamId(team.id); setAddingUserId("none"); }}
                              data-testid={`button-manage-members-${team.id}`}
                            >
                              <UserPlus className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>{t("teams.manage_members")}</TooltipContent>
                        </Tooltip>
                      )}
                      {canManage && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(team.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {team.description && <p className="text-sm text-muted-foreground">{team.description}</p>}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 mb-3">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{members.length} {t("common.member")}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {members.slice(0, 5).map(member => (
                      <div key={member.id} className="flex items-center gap-1.5" data-testid={`member-${member.id}`}>
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                            {member.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs text-foreground">{member.name.split(" ")[0]}</span>
                      </div>
                    ))}
                    {members.length > 5 && (
                      <span className="text-xs text-muted-foreground">+{members.length - 5}</span>
                    )}
                  </div>
                  {members.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-2">{t("teams.no_members")}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 text-muted-foreground">
          <Users className="h-12 w-12 mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">{t("teams.no_teams")}</p>
        </div>
      )}

      {/* Create Team Dialog */}
      {canManage && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("teams.create_title")}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("teams.name_label")}</FormLabel>
                    <FormControl><Input {...field} placeholder={t("teams.name_placeholder")} data-testid="input-team-name" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("common.description")}</FormLabel>
                    <FormControl><Textarea {...field} placeholder={t("teams.desc_placeholder")} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                  <Button type="submit" disabled={createTeam.isPending} data-testid="button-submit-team">
                    {createTeam.isPending ? t("common.creating") : t("common.create")}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      )}

      {/* Manage Members Dialog */}
      <Dialog open={managingTeamId != null} onOpenChange={(o) => { if (!o) setManagingTeamId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("teams.manage_title")}{managingTeam ? ` — ${managingTeam.name}` : ""}</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-1">
            {/* Current Members */}
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-2">{t("teams.current_members")}</p>
              {managingTeamMembers.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">{t("teams.no_members")}</p>
              ) : (
                <div className="space-y-2">
                  {managingTeamMembers.map(member => (
                    <div key={member.id} className="flex items-center justify-between p-2 rounded-lg border border-border bg-muted/30">
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-xs bg-primary text-primary-foreground">{member.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">{member.name}</span>
                      </div>
                      <Button
                        variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => handleRemoveMember(member.id)}
                        disabled={updateUser.isPending}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Member */}
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-2">{t("teams.add_existing")}</p>
              <div className="flex gap-2">
                <Select value={addingUserId} onValueChange={setAddingUserId}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder={t("teams.select_member")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("teams.select_member")}</SelectItem>
                    {usersNotInTeam.map(u => (
                      <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  onClick={handleAddMember}
                  disabled={addingUserId === "none" || updateUser.isPending}
                  className="flex-shrink-0"
                >
                  <UserPlus className="h-4 w-4 me-1" />
                  {t("teams.add_member")}
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setManagingTeamId(null)}>{t("common.cancel")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
