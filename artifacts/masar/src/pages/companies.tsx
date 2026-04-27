import { useState, useEffect, useCallback } from "react";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Building2, Plus, Send, Users, Loader2, Trash2,
  CheckCircle, UserPlus, Crown, Mail, Eye, UserCircle, MapPin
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
  company, user, t, lang,
  inviteInput, setInviteInput,
  inviteLoading, onInvite,
  inviteMessage, deleteLoading, onDelete,
  isActive, onSetActive, switchingActive,
}: {
  company: Company;
  user: ReturnType<typeof useAuth>["user"];
  t: (k: string) => string;
  lang: string;
  inviteInput: string;
  setInviteInput: (v: string) => void;
  inviteLoading: boolean;
  onInvite: () => void;
  inviteMessage: { ok: boolean; msg: string } | null;
  deleteLoading: boolean;
  onDelete: () => void;
  isActive: boolean;
  onSetActive: () => void;
  switchingActive: boolean;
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

        {company.isOwner && (
          <div className="p-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <UserPlus className="h-3.5 w-3.5" />{t("companies.invite_label")}
            </p>
            <div className="flex gap-2">
              <Input
                placeholder={t("companies.invite_placeholder")}
                value={inviteInput}
                onChange={e => setInviteInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && onInvite()}
                dir="ltr"
                className="flex-1 text-sm"
              />
              <Button
                size="sm" onClick={onInvite}
                disabled={inviteLoading || !inviteInput.trim()}
                className="gap-1.5"
              >
                {inviteLoading
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <><Send className="h-3.5 w-3.5" />{t("common.send")}</>}
              </Button>
            </div>
            {inviteMessage?.msg && (
              <div className={`mt-2 flex items-center gap-1.5 text-xs p-2 rounded-md ${inviteMessage.ok ? "text-green-700 bg-green-50 border border-green-200" : "text-destructive bg-destructive/10 border border-destructive/20"}`}>
                {inviteMessage.ok ? <CheckCircle className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
                {inviteMessage.msg}
              </div>
            )}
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
  const { t, lang } = useLanguage();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  const [inviteInputs, setInviteInputs] = useState<Record<number, string>>({});
  const [inviteLoading, setInviteLoading] = useState<number | null>(null);
  const [inviteMessages, setInviteMessages] = useState<Record<number, { ok: boolean; msg: string }>>({});

  const [deleteLoading, setDeleteLoading] = useState<number | null>(null);
  const [switchingActiveId, setSwitchingActiveId] = useState<number | null>(null);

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

  const handleInvite = async (companyId: number) => {
    const input = inviteInputs[companyId]?.trim();
    if (!input) return;
    setInviteLoading(companyId);
    setInviteMessages(prev => ({ ...prev, [companyId]: { ok: false, msg: "" } }));
    try {
      await apiFetch(`/api/companies/${companyId}/invite`, {
        method: "POST",
        body: JSON.stringify({ emailOrUsername: input }),
      });
      setInviteInputs(prev => ({ ...prev, [companyId]: "" }));
      setInviteMessages(prev => ({ ...prev, [companyId]: { ok: true, msg: t("companies.invite_success") } }));
      await fetchCompanies();
    } catch (err) {
      setInviteMessages(prev => ({ ...prev, [companyId]: { ok: false, msg: err instanceof Error ? err.message : t("companies.invite_error") } }));
    } finally { setInviteLoading(null); }
  };

  const handleDelete = async (companyId: number) => {
    if (!confirm(t("companies.delete_confirm"))) return;
    setDeleteLoading(companyId);
    try {
      await apiFetch(`/api/companies/${companyId}`, { method: "DELETE" });
      await fetchCompanies();
    } catch { }
    finally { setDeleteLoading(null); }
  };

  const owned = companies.filter(c => c.isOwner);
  const memberOf = companies.filter(c => !c.isOwner);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("companies.title")}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t("companies.subtitle")}</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              {t("companies.new")}
            </Button>
          </DialogTrigger>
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
                    user={user}
                    t={t}
                    lang={lang}
                    inviteInput={inviteInputs[company.id] ?? ""}
                    setInviteInput={v => setInviteInputs(prev => ({ ...prev, [company.id]: v }))}
                    inviteLoading={inviteLoading === company.id}
                    onInvite={() => handleInvite(company.id)}
                    inviteMessage={inviteMessages[company.id] ?? null}
                    deleteLoading={deleteLoading === company.id}
                    onDelete={() => handleDelete(company.id)}
                    isActive={user?.companyId === company.id}
                    onSetActive={() => handleSetActive(company.id)}
                    switchingActive={switchingActiveId === company.id}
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
                    user={user}
                    t={t}
                    lang={lang}
                    inviteInput=""
                    setInviteInput={() => {}}
                    inviteLoading={false}
                    onInvite={() => {}}
                    inviteMessage={null}
                    deleteLoading={false}
                    onDelete={() => {}}
                    isActive={user?.companyId === company.id}
                    onSetActive={() => {}}
                    switchingActive={false}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
