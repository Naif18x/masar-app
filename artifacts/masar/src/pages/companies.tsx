import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Building2, Plus, Users, Loader2, Trash2,
  UserPlus, Crown, Eye, UserCircle, MapPin, AlertTriangle
} from "lucide-react";

interface CompanyMember {
  id: number; name: string; email: string; username: string | null;
  role: string; avatarUrl: string | null;
}

interface Company {
  id: number; name: string; ownerId: number; createdAt: string;
  members: CompanyMember[];
  pendingCount: number;
  isOwner: boolean;
}

function CompanyCard({
  company, t,
  deleteLoading, onDelete,
  isActive, onSetActive, switchingActive,
  onInviteClick,
}: {
  company: Company;
  t: (k: string) => string;
  deleteLoading: boolean;
  onDelete: () => void;
  isActive: boolean;
  onSetActive: () => void;
  switchingActive: boolean;
  onInviteClick: () => void;
}) {
  return (
    <Card className={`overflow-hidden ${isActive ? "ring-2 ring-primary/60 border-primary/40" : ""}`}>
      <CardHeader className={isActive ? "bg-primary/10 border-b border-primary/20" : "bg-sidebar/30 border-b border-sidebar-border"}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-lg">{company.name}</CardTitle>
                {isActive && (
                  <Badge variant="default" className="text-[10px] gap-1 py-0 bg-primary">
                    <MapPin className="h-2.5 w-2.5" />{t("companies.active_badge")}
                  </Badge>
                )}
                {company.isOwner ? (
                  <Badge variant="secondary" className="text-[10px] gap-1 py-0">
                    <Crown className="h-2.5 w-2.5" />{t("companies.owner_badge")}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] gap-1 py-0">
                    <Eye className="h-2.5 w-2.5" />{t("companies.member_badge")}
                  </Badge>
                )}
              </div>
              <CardDescription className="mt-0.5">
                {company.members.length} {t("common.members")}
                {company.isOwner && <> · {company.pendingCount} {t("companies.pending_invites")}</>}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {company.isOwner && !isActive && (
              <Button
                variant="outline" size="sm"
                onClick={onSetActive}
                disabled={switchingActive}
                className="gap-1.5"
              >
                {switchingActive
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <><MapPin className="h-3.5 w-3.5" />{t("companies.set_active")}</>}
              </Button>
            )}
            {company.isOwner && (
              <Button
                variant="default" size="sm"
                onClick={onInviteClick}
                className="gap-1.5"
                data-testid={`button-invite-members-${company.id}`}
              >
                <UserPlus className="h-3.5 w-3.5" />{t("companies.invite_members")}
              </Button>
            )}
            {company.isOwner && (
              <Button
                variant="ghost" size="icon"
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={onDelete} disabled={deleteLoading}
              >
                {deleteLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {company.members.length > 0 && (
          <div className="p-4 border-b border-border">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />{t("companies.members_label")}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {company.members.map(member => {
                return (
                  <div key={member.id} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-muted flex items-center justify-center">
                      {member.avatarUrl ? (
                        <img src={member.avatarUrl} alt={member.name} className="w-full h-full object-cover" />
                      ) : (
                        <UserCircle className="w-6 h-6 text-muted-foreground" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{member.name}</p>
                      <p className="text-xs text-muted-foreground truncate" dir="ltr">
                        {member.username ? `@${member.username}` : member.email}
                      </p>
                    </div>
                    <Badge variant={member.role === "manager" ? "default" : "secondary"} className="text-[10px]">
                      {member.role === "manager" ? t("common.role_manager") : t("common.role_member")}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {company.members.length === 0 && !company.isOwner && (
          <div className="p-8 text-center text-muted-foreground text-sm">
            {t("companies.no_members")}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function Companies() {
  const { user, refreshUser } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  const [deleteLoading, setDeleteLoading] = useState<number | null>(null);
  const [switchingActiveId, setSwitchingActiveId] = useState<number | null>(null);

  // Only registered managers can create new companies.
  const canCreateCompany = user?.role === "manager";

  const handleInviteClick = (companyId: number) => {
    setLocation(`/invitations?companyId=${companyId}`);
  };

  const handleSetActive = async (companyId: number) => {
    setSwitchingActiveId(companyId);
    try {
      await apiFetch("/api/auth/active-company", {
        method: "PATCH",
        body: JSON.stringify({ companyId }),
      });
      await refreshUser();
      window.location.reload();
    } catch {
    } finally {
      setSwitchingActiveId(null);
    }
  };

  const fetchCompanies = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/api/companies") as Company[];
      setCompanies(data);
    } catch { setCompanies([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchCompanies(); }, [fetchCompanies]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    if (!createName.trim()) return;
    setCreateLoading(true);
    try {
      await apiFetch("/api/companies", { method: "POST", body: JSON.stringify({ name: createName.trim() }) });
      setCreateName("");
      setCreateOpen(false);
      await fetchCompanies();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : t("companies.create_error"));
    } finally { setCreateLoading(false); }
  };

  const [confirmDeleteCompany, setConfirmDeleteCompany] = useState<Company | null>(null);

  const handleDelete = (companyId: number) => {
    const co = companies.find(c => c.id === companyId);
    if (co) setConfirmDeleteCompany(co);
  };

  const performDelete = async () => {
    if (!confirmDeleteCompany) return;
    const companyId = confirmDeleteCompany.id;
    setDeleteLoading(companyId);
    try {
      await apiFetch(`/api/companies/${companyId}`, { method: "DELETE" });
      toast({ title: t("companies.delete_success") });
      setConfirmDeleteCompany(null);
      await fetchCompanies();
      await refreshUser();
    } catch (err: any) {
      toast({ title: err?.message || t("companies.delete_error"), variant: "destructive" });
    }
    finally { setDeleteLoading(null); }
  };

  // Sort each section so the user's currently-active company appears first.
  const sortActiveFirst = (a: Company, b: Company) => {
    const aActive = user?.companyId === a.id ? -1 : 0;
    const bActive = user?.companyId === b.id ? -1 : 0;
    return aActive - bActive;
  };
  const owned = companies.filter(c => c.isOwner).sort(sortActiveFirst);
  const memberOf = companies.filter(c => !c.isOwner).sort(sortActiveFirst);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("companies.title")}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t("companies.subtitle")}</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          {canCreateCompany && (
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-create-company">
                <Plus className="h-4 w-4" />
                {t("companies.new")}
              </Button>
            </DialogTrigger>
          )}
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t("companies.create_title")}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="company-name">{t("companies.name_label")}</Label>
                <Input
                  id="company-name"
                  placeholder={t("companies.name_placeholder")}
                  value={createName}
                  onChange={e => setCreateName(e.target.value)}
                  autoFocus
                />
              </div>
              {createError && <p className="text-sm text-destructive">{createError}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>{t("common.cancel")}</Button>
                <Button type="submit" disabled={createLoading || !createName.trim()}>
                  {createLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.create")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : companies.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center">
            <Building2 className="h-14 w-14 mx-auto mb-4 text-muted-foreground/30" />
            <p className="font-semibold text-muted-foreground">{t("companies.no_companies")}</p>
            <p className="text-sm text-muted-foreground mt-1">{t("companies.no_companies_hint")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {owned.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                <Crown className="h-3.5 w-3.5" />{t("companies.owned_by")}
              </h2>
              <div className="space-y-4">
                {owned.map(company => (
                  <CompanyCard
                    key={company.id}
                    company={company}
                    t={t}
                    deleteLoading={deleteLoading === company.id}
                    onDelete={() => handleDelete(company.id)}
                    isActive={user?.companyId === company.id}
                    onSetActive={() => handleSetActive(company.id)}
                    switchingActive={switchingActiveId === company.id}
                    onInviteClick={() => handleInviteClick(company.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {memberOf.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                <Users className="h-3.5 w-3.5" />{t("companies.member_of")}
              </h2>
              <div className="space-y-4">
                {memberOf.map(company => (
                  <CompanyCard
                    key={company.id}
                    company={company}
                    t={t}
                    deleteLoading={false}
                    onDelete={() => {}}
                    isActive={user?.companyId === company.id}
                    onSetActive={() => {}}
                    switchingActive={false}
                    onInviteClick={() => {}}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <AlertDialog open={!!confirmDeleteCompany} onOpenChange={(o) => { if (!o) setConfirmDeleteCompany(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              {t("companies.delete_confirm_title")}
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                {t("companies.delete_confirm_desc").replace("{name}", confirmDeleteCompany?.name ?? "")}
              </span>
              {confirmDeleteCompany && confirmDeleteCompany.members.length > 0 && (
                <span className="block font-medium text-destructive">
                  {t("companies.delete_kick_warning").replace("{count}", String(confirmDeleteCompany.members.length))}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLoading !== null}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteLoading !== null}
              onClick={(e) => { e.preventDefault(); performDelete(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-company"
            >
              {deleteLoading !== null
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : t("companies.delete_confirm_button")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
