import { useState, useEffect, useCallback } from "react";
import { useCreateUser, useDeleteUser, useListTeams, getListUsersQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, UserCircle, Trash2, Shield, Pencil, ShieldCheck, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useLanguage } from "@/contexts/language-context";
import { useAuth, apiFetch } from "@/contexts/auth-context";

const ALL_PERMISSIONS = [
  "manage_teams", "manage_users", "create_projects", "delete_projects",
  "create_tasks", "delete_tasks", "manage_roles", "manage_company", "view_analytics",
  "view_dashboard",
] as const;

type Permission = typeof ALL_PERMISSIONS[number];

interface Role {
  id: number;
  name: string;
  description: string | null;
  companyId: number | null;
  permissions: string;
}

const userSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  role: z.enum(["manager", "member"]),
  teamId: z.string().optional(),
});

type UserForm = z.infer<typeof userSchema>;

const roleSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  permissions: z.array(z.string()),
});

type RoleForm = z.infer<typeof roleSchema>;

export function Users() {
  const { t } = useLanguage();
  const { user: currentUser, hasPermission } = useAuth();
  const canManageUsers = hasPermission("manage_users");
  const canManageRoles = hasPermission("manage_roles");

  const [tab, setTab] = useState<"users" | "roles">("users");
  const [userOpen, setUserOpen] = useState(false);
  const companyId = currentUser?.companyId ?? null;
  const { data: users, isLoading } = useQuery<Array<{ id: number; name: string; email: string; role: "manager" | "member"; teamId?: number | null; customRoleId?: number | null; avatarUrl?: string | null; companyId?: number | null }>>({
    queryKey: ["/api/users", { companyId }],
    queryFn: () => companyId
      ? apiFetch(`/api/users?companyId=${companyId}`) as Promise<Array<{ id: number; name: string; email: string; role: "manager" | "member"; teamId?: number | null; customRoleId?: number | null; avatarUrl?: string | null; companyId?: number | null }>>
      : Promise.resolve([]),
    enabled: !!currentUser,
  });
  const { data: teams } = useListTeams();
  const createUser = useCreateUser();
  const deleteUser = useDeleteUser();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [roles, setRoles] = useState<Role[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);

  const [assigningUserId, setAssigningUserId] = useState<number | null>(null);
  const [assignRoleOpen, setAssignRoleOpen] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");

  const fetchRoles = useCallback(async () => {
    setRolesLoading(true);
    try {
      const data = await apiFetch("/api/roles") as Role[];
      setRoles(data);
    } catch { setRoles([]); }
    finally { setRolesLoading(false); }
  }, []);

  useEffect(() => { fetchRoles(); }, [fetchRoles]);

  const userForm = useForm<UserForm>({
    resolver: zodResolver(userSchema),
    defaultValues: { name: "", email: "", role: "member" },
  });

  const roleForm = useForm<RoleForm>({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: "", description: "", permissions: [] },
  });

  const onSubmitUser = (values: UserForm) => {
    createUser.mutate(
      { data: { name: values.name, email: values.email, role: values.role, teamId: values.teamId ? parseInt(values.teamId, 10) : null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
          setUserOpen(false);
          userForm.reset();
          toast({ title: t("users.add_success") });
        },
        onError: () => toast({ title: t("users.add_error"), variant: "destructive" }),
      }
    );
  };

  const [confirmKickUser, setConfirmKickUser] = useState<{ id: number; name: string } | null>(null);

  const handleConfirmKick = () => {
    if (!confirmKickUser || !canManageUsers) return;
    deleteUser.mutate({ id: confirmKickUser.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
        toast({ title: t("users.kick_success") });
        setConfirmKickUser(null);
      },
      onError: (err: any) => {
        toast({ title: err?.message || t("users.kick_error"), variant: "destructive" });
        setConfirmKickUser(null);
      },
    });
  };

  const onSubmitRole = async (values: RoleForm) => {
    try {
      if (editingRole) {
        await apiFetch(`/api/roles/${editingRole.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name: values.name, description: values.description, permissions: values.permissions }),
        });
        toast({ title: t("roles.update_success") });
      } else {
        await apiFetch("/api/roles", {
          method: "POST",
          body: JSON.stringify({ name: values.name, description: values.description, permissions: values.permissions }),
        });
        toast({ title: t("roles.create_success") });
      }
      setRoleDialogOpen(false);
      setEditingRole(null);
      roleForm.reset({ name: "", description: "", permissions: [] });
      await fetchRoles();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  };

  const handleDeleteRole = async (id: number) => {
    try {
      await apiFetch(`/api/roles/${id}`, { method: "DELETE" });
      toast({ title: t("roles.delete_success") });
      await fetchRoles();
    } catch {}
  };

  const openEditRole = (role: Role) => {
    setEditingRole(role);
    const perms = role.permissions ? role.permissions.split(",").filter(Boolean) : [];
    roleForm.reset({ name: role.name, description: role.description ?? "", permissions: perms });
    setRoleDialogOpen(true);
  };

  const openCreateRole = () => {
    setEditingRole(null);
    roleForm.reset({ name: "", description: "", permissions: [] });
    setRoleDialogOpen(true);
  };

  const openAssignRole = (userId: number) => {
    const u = users?.find(u => u.id === userId);
    const crid = (u as { customRoleId?: number | null })?.customRoleId;
    setAssigningUserId(userId);
    setSelectedRoleId(crid ? String(crid) : "none");
    setAssignRoleOpen(true);
  };

  const handleAssignRole = async () => {
    if (assigningUserId == null) return;
    try {
      const roleId = selectedRoleId && selectedRoleId !== "none" ? parseInt(selectedRoleId) : null;
      await apiFetch("/api/roles/assign", {
        method: "POST",
        body: JSON.stringify({
          targetUserId: assigningUserId,
          roleId,
        }),
      });
      toast({ title: t("roles.assign_success") });
      setAssignRoleOpen(false);
      queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  };

  const getTeamName = (teamId: number | null | undefined) => teams?.find(t => t.id === teamId)?.name ?? "—";
  const getRoleName = (roleId: number | null | undefined) => {
    if (!roleId) return null;
    return roles.find(r => r.id === roleId)?.name ?? null;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("users.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("users.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          {tab === "users" && canManageUsers && (
            <Button onClick={() => setUserOpen(true)} data-testid="button-create-user">
              <Plus className="h-4 w-4 me-2" />
              {t("users.new")}
            </Button>
          )}
          {tab === "roles" && canManageRoles && (
            <Button onClick={openCreateRole}>
              <Plus className="h-4 w-4 me-2" />
              {t("roles.new")}
            </Button>
          )}
        </div>
      </div>

      <div className="flex border-b border-border gap-4">
        <button
          onClick={() => setTab("users")}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors ${tab === "users" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <span className="flex items-center gap-1.5"><UserCircle className="h-4 w-4" />{t("users.title")}</span>
        </button>
        <button
          onClick={() => setTab("roles")}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors ${tab === "roles" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <span className="flex items-center gap-1.5"><Shield className="h-4 w-4" />{t("roles.title")}</span>
        </button>
      </div>

      {tab === "users" && (
        isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
        ) : users && users.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {users.map((user) => {
              const customRoleId = (user as { customRoleId?: number | null }).customRoleId;
              const roleName = getRoleName(customRoleId);
              return (
                <Card key={user.id} className="border-border hover:shadow-sm transition-shadow" data-testid={`card-user-${user.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                            {user.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{user.name}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{t("common.team")}: {getTeamName(user.teamId)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-end">
                        <Badge variant={user.role === "manager" ? "default" : "secondary"} className="text-xs">
                          {user.role === "manager" ? t("common.role_manager") : t("common.member")}
                        </Badge>
                        {roleName && (
                          <Badge variant="outline" className="text-xs gap-1">
                            <ShieldCheck className="h-3 w-3" />{roleName}
                          </Badge>
                        )}
                        {canManageRoles && user.id !== currentUser?.id && user.role !== "manager" && (
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => openAssignRole(user.id)}>
                            <Shield className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canManageUsers && user.id !== currentUser?.id && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => setConfirmKickUser({ id: user.id, name: user.name })}
                            data-testid={`button-delete-user-${user.id}`}
                          >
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
            <UserCircle className="h-12 w-12 mx-auto mb-3 opacity-40" />
            <p className="text-lg font-medium">{t("users.no_users")}</p>
          </div>
        )
      )}

      {tab === "roles" && (
        rolesLoading ? (
          <div className="space-y-3">{[1, 2].map(i => <Skeleton key={i} className="h-24 w-full" />)}</div>
        ) : roles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {roles.map(role => {
              const perms = role.permissions ? role.permissions.split(",").filter(Boolean) : [];
              return (
                <Card key={role.id} className="border-border">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Shield className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{role.name}</p>
                          {role.description && <p className="text-xs text-muted-foreground mt-0.5">{role.description}</p>}
                          <div className="flex flex-wrap gap-1 mt-2">
                            {perms.map(p => (
                              <Badge key={p} variant="secondary" className="text-[10px]">
                                {t(`perm.${p}` as Parameters<typeof t>[0])}
                              </Badge>
                            ))}
                            {perms.length === 0 && (
                              <span className="text-xs text-muted-foreground italic">{t("common.no_data")}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      {canManageRoles && (
                        <div className="flex gap-1 flex-shrink-0">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditRole(role)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteRole(role.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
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
            <Shield className="h-12 w-12 mx-auto mb-3 opacity-40" />
            <p className="text-lg font-medium">{t("roles.no_roles")}</p>
            {canManageRoles && (
              <Button className="mt-4" onClick={openCreateRole}>
                <Plus className="h-4 w-4 me-2" />{t("roles.new")}
              </Button>
            )}
          </div>
        )
      )}

      {canManageUsers && (
        <Dialog open={userOpen} onOpenChange={setUserOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{t("users.add_title")}</DialogTitle></DialogHeader>
            <Form {...userForm}>
              <form onSubmit={userForm.handleSubmit(onSubmitUser)} className="space-y-4">
                <FormField control={userForm.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("profile.fullname")}</FormLabel>
                    <FormControl><Input {...field} placeholder={t("users.name_placeholder")} data-testid="input-user-name" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={userForm.control} name="email" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.email")}</FormLabel>
                    <FormControl><Input {...field} type="email" placeholder="example@domain.com" data-testid="input-user-email" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={userForm.control} name="role" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("users.role")}</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="manager">{t("common.role_manager")}</SelectItem>
                          <SelectItem value="member">{t("common.member")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={userForm.control} name="teamId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("common.team")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder={t("users.select_team")} /></SelectTrigger></FormControl>
                        <SelectContent>
                          {teams?.map(tm => <SelectItem key={tm.id} value={String(tm.id)}>{tm.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setUserOpen(false)}>{t("common.cancel")}</Button>
                  <Button type="submit" disabled={createUser.isPending} data-testid="button-submit-user">
                    {createUser.isPending ? t("users.adding") : t("users.add")}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={roleDialogOpen} onOpenChange={v => { setRoleDialogOpen(v); if (!v) { setEditingRole(null); roleForm.reset(); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingRole ? t("roles.edit_title") : t("roles.create_title")}</DialogTitle>
          </DialogHeader>
          <Form {...roleForm}>
            <form onSubmit={roleForm.handleSubmit(onSubmitRole)} className="space-y-4">
              <FormField control={roleForm.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("roles.name_label")}</FormLabel>
                  <FormControl><Input {...field} placeholder={t("roles.name_placeholder")} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={roleForm.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("roles.desc_label")}</FormLabel>
                  <FormControl><Textarea {...field} rows={2} /></FormControl>
                </FormItem>
              )} />
              <FormField control={roleForm.control} name="permissions" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("roles.permissions_label")}</FormLabel>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {ALL_PERMISSIONS.map(perm => (
                      <label key={perm} className="flex items-center gap-2 cursor-pointer rounded-md border border-border p-2.5 hover:bg-muted/50 transition-colors">
                        <Checkbox
                          checked={field.value.includes(perm)}
                          onCheckedChange={checked => {
                            const next = checked
                              ? [...field.value, perm]
                              : field.value.filter(p => p !== perm);
                            field.onChange(next);
                          }}
                        />
                        <span className="text-sm">{t(`perm.${perm}` as Parameters<typeof t>[0])}</span>
                      </label>
                    ))}
                  </div>
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setRoleDialogOpen(false); setEditingRole(null); roleForm.reset(); }}>{t("common.cancel")}</Button>
                <Button type="submit">
                  {editingRole ? t("common.save") : t("common.create")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={assignRoleOpen} onOpenChange={setAssignRoleOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("roles.assign_success").replace("تم تعيين", "تعيين").replace("Role assigned to user", "Assign Role to User")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Select value={selectedRoleId} onValueChange={setSelectedRoleId}>
              <SelectTrigger><SelectValue placeholder={t("users.role")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("common.none")}</SelectItem>
                {roles.map(r => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignRoleOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={handleAssignRole}>{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmKickUser} onOpenChange={(o) => { if (!o) setConfirmKickUser(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("users.kick_confirm_title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("users.kick_confirm_desc").replace("{name}", confirmKickUser?.name ?? "")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteUser.isPending}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteUser.isPending}
              onClick={(e) => { e.preventDefault(); handleConfirmKick(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-kick-user"
            >
              {deleteUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("users.kick_confirm_button")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
