import { useState, useEffect, useCallback } from "react";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CheckCircle, XCircle, Send, Mail, Clock, Users, Building2, Loader2 } from "lucide-react";

interface IncomingInvite {
  id: number;
  companyId: number;
  status: string;
  createdAt: string;
  company: { id: number; name: string } | null;
  sender: { name: string; username: string | null } | null;
}

interface OutgoingInvite {
  id: number;
  invitedEmail: string;
  status: string;
  createdAt: string;
  targetUser: { name: string; username: string | null; avatarUrl: string | null } | null;
}

function useStatusLabel(t: (k: string) => string) {
  return (status: string): { label: string; variant: "default" | "secondary" | "destructive" } => ({
    pending:  { label: t("common.pending"),  variant: "secondary" },
    accepted: { label: t("common.accepted"), variant: "default" },
    declined: { label: t("common.declined"), variant: "destructive" },
  }[status] ?? { label: status, variant: "secondary" as const });
}

export function Invitations() {
  const { user, refreshUser } = useAuth();
  const { t } = useLanguage();
  const getStatusLabel = useStatusLabel(t);
  const [incoming, setIncoming] = useState<IncomingInvite[]>([]);
  const [outgoing, setOutgoing] = useState<OutgoingInvite[]>([]);
  const [loadingIncoming, setLoadingIncoming] = useState(true);
  const [loadingOutgoing, setLoadingOutgoing] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [inviteInput, setInviteInput] = useState("");
  const [sendLoading, setSendLoading] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sendSuccess, setSendSuccess] = useState("");
  const [activeCompanyName, setActiveCompanyName] = useState<string>("");

  const isOwner = user?.companyId !== null && user?.companyId !== undefined;

  useEffect(() => {
    if (!user?.companyId) { setActiveCompanyName(""); return; }
    apiFetch("/api/companies")
      .then((cs) => {
        const list = cs as Array<{ id: number; name: string }>;
        const match = list.find(c => c.id === user.companyId);
        setActiveCompanyName(match?.name ?? "");
      })
      .catch(() => setActiveCompanyName(""));
  }, [user?.companyId]);

  const fetchIncoming = useCallback(async () => {
    setLoadingIncoming(true);
    try {
      const d = await apiFetch("/api/invitations/incoming") as IncomingInvite[];
      setIncoming(d);
    } catch { setIncoming([]); }
    finally { setLoadingIncoming(false); }
  }, []);

  const fetchOutgoing = useCallback(async () => {
    setLoadingOutgoing(true);
    try {
      const d = await apiFetch("/api/invitations/outgoing") as OutgoingInvite[];
      setOutgoing(d);
    } catch { setOutgoing([]); }
    finally { setLoadingOutgoing(false); }
  }, []);

  useEffect(() => {
    fetchIncoming();
    fetchOutgoing();
  }, [fetchIncoming, fetchOutgoing]);

  const handleAccept = async (id: number) => {
    setActionLoading(id);
    try {
      await apiFetch(`/api/invitations/${id}/accept`, { method: "PATCH" });
      await fetchIncoming();
      await refreshUser();
    } catch (e) {
      alert(e instanceof Error ? e.message : "خطأ");
    } finally { setActionLoading(null); }
  };

  const handleDecline = async (id: number) => {
    setActionLoading(id);
    try {
      await apiFetch(`/api/invitations/${id}/decline`, { method: "PATCH" });
      await fetchIncoming();
    } catch (e) {
      alert(e instanceof Error ? e.message : "خطأ");
    } finally { setActionLoading(null); }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError("");
    setSendSuccess("");
    if (!inviteInput.trim()) return;
    setSendLoading(true);
    try {
      await apiFetch("/api/invitations", {
        method: "POST",
        body: JSON.stringify({ emailOrUsername: inviteInput.trim() }),
      });
      setSendSuccess(`تم إرسال الدعوة إلى ${inviteInput.trim()} بنجاح`);
      setInviteInput("");
      await fetchOutgoing();
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "خطأ في الإرسال");
    } finally { setSendLoading(false); }
  };

  const pendingIncoming = incoming.filter((i) => i.status === "pending");

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("invitations.title")}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t("invitations.subtitle")}</p>
      </div>

      {/* Incoming invitations */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">{t("invitations.incoming_title")}</CardTitle>
            {pendingIncoming.length > 0 && (
              <Badge variant="destructive" className="text-xs">{pendingIncoming.length}</Badge>
            )}
          </div>
          <CardDescription>{t("invitations.incoming_desc")}</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingIncoming ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : incoming.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Mail className="h-10 w-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">{t("invitations.no_incoming")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {incoming.map((inv) => {
                const s = getStatusLabel(inv.status);
                return (
                  <div key={inv.id} className="flex items-center justify-between p-4 rounded-lg border bg-card gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-sidebar-primary/10 flex items-center justify-center flex-shrink-0">
                        <Building2 className="h-5 w-5 text-sidebar-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{inv.company?.name ?? "شركة"}</p>
                        <p className="text-xs text-muted-foreground">
                          دعوة من {inv.sender?.name ?? "مجهول"}
                          {inv.sender?.username && <span className="text-sidebar-primary"> @{inv.sender.username}</span>}
                        </p>
                        <p className="text-xs text-muted-foreground">{new Date(inv.createdAt).toLocaleDateString("ar-SA")}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {inv.status === "pending" ? (
                        <>
                          <Button
                            size="sm"
                            onClick={() => handleAccept(inv.id)}
                            disabled={actionLoading === inv.id}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            {actionLoading === inv.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CheckCircle className="h-4 w-4 me-1" />{t("common.accept")}</>}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDecline(inv.id)}
                            disabled={actionLoading === inv.id}
                            className="text-destructive hover:text-destructive border-destructive/30"
                          >
                            {actionLoading === inv.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><XCircle className="h-4 w-4 me-1" />{t("common.decline")}</>}
                          </Button>
                        </>
                      ) : (
                        <Badge variant={s.variant}>{s.label}</Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Send invitation — only for company owners */}
      {isOwner && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Send className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">{t("invitations.send_title")}</CardTitle>
            </div>
            <CardDescription>
              {t("invitations.send_desc")}
              {activeCompanyName && (
                <span className="block mt-1.5 text-xs">
                  <Badge variant="outline" className="gap-1 font-normal">
                    <Building2 className="h-3 w-3" />
                    {t("invitations.inviting_to")}{" "}
                    <span className="font-semibold text-foreground">{activeCompanyName}</span>
                  </Badge>
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSendInvite} className="flex gap-3">
              <Input
                placeholder={t("invitations.send_input")}
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                dir="ltr"
                className="flex-1 text-left"
              />
              <Button type="submit" disabled={sendLoading || !inviteInput.trim()}>
                {sendLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="h-4 w-4 me-2" />{t("common.send")}</>}
              </Button>
            </form>
            {sendSuccess && (
              <div className="mt-3 flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 p-3 rounded-lg">
                <CheckCircle className="h-4 w-4" />{sendSuccess}
              </div>
            )}
            {sendError && (
              <div className="mt-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 p-3 rounded-lg">
                {sendError}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Outgoing invitations */}
      {isOwner && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">{t("invitations.outgoing_title")}</CardTitle>
            </div>
            <CardDescription>{t("invitations.outgoing_desc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingOutgoing ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : outgoing.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">{t("invitations.no_outgoing")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {outgoing.map((inv) => {
                  const s = getStatusLabel(inv.status);
                  return (
                    <div key={inv.id} className="flex items-center justify-between p-4 rounded-lg border bg-card gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center flex-shrink-0 overflow-hidden">
                          {inv.targetUser?.avatarUrl ? (
                            <img src={inv.targetUser.avatarUrl} className="w-full h-full object-cover" alt="" />
                          ) : (
                            <Users className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">
                            {inv.targetUser?.name ?? inv.invitedEmail}
                          </p>
                          {inv.targetUser?.username && (
                            <p className="text-xs text-sidebar-primary">@{inv.targetUser.username}</p>
                          )}
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {new Date(inv.createdAt).toLocaleDateString("ar-SA")}
                          </div>
                        </div>
                      </div>
                      <Badge variant={s.variant}>{s.label}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* No company state */}
      {!isOwner && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center">
            <Building2 className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
            <p className="font-medium text-muted-foreground">{t("invitations.no_company")}</p>
            <p className="text-sm text-muted-foreground mt-1">{t("invitations.no_company_hint")}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
