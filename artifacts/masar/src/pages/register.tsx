import { useState, useEffect, useRef } from "react";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link, useLocation } from "wouter";
import { Loader2, LayoutDashboard, CheckCircle, XCircle, Building2, UserCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const USERNAME_RE = /^[a-z0-9._-]+$/;
const CLEAN_RE = /[^a-z0-9._-]/g;

export function Register() {
  const { register } = useAuth();
  const { t, lang } = useLanguage();
  const [, navigate] = useLocation();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [accountType, setAccountType] = useState<"manager" | "member">("member");
  const [companyName, setCompanyName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const usernameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleUsernameChange = (val: string) => {
    const clean = val.toLowerCase().replace(CLEAN_RE, "");
    setUsername(clean);
    if (!clean) { setUsernameStatus("idle"); return; }
    if (clean.length < 3 || !USERNAME_RE.test(clean)) { setUsernameStatus("invalid"); return; }
    setUsernameStatus("checking");
    if (usernameTimer.current) clearTimeout(usernameTimer.current);
    usernameTimer.current = setTimeout(async () => {
      try {
        const d = await apiFetch(`/api/auth/check-username?username=${encodeURIComponent(clean)}`) as { available: boolean };
        setUsernameStatus(d.available ? "available" : "taken");
      } catch {
        setUsernameStatus("idle");
      }
    }, 400);
  };

  useEffect(() => () => { if (usernameTimer.current) clearTimeout(usernameTimer.current); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) { setError("كلمتا المرور غير متطابقتين"); return; }
    if (password.length < 6) { setError(t("auth.pass_placeholder")); return; }
    if (usernameStatus === "taken") { setError("اسم المستخدم مأخوذ"); return; }
    if (usernameStatus === "invalid" || username.length < 3) { setError("اسم المستخدم غير صالح"); return; }
    if (accountType === "manager" && !companyName.trim()) { setError(t("auth.company_required")); return; }
    setLoading(true);
    try {
      const u = await register(name, username, email, password, accountType, companyName.trim() || undefined);
      navigate(!u.companyId ? "/companies" : (u.role === "manager" ? "/" : "/activity"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ في إنشاء الحساب");
    } finally {
      setLoading(false);
    }
  };

  const usernameHint = () => {
    if (usernameStatus === "checking") return <span className="text-muted-foreground text-xs flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />{t("common.checking")}</span>;
    if (usernameStatus === "available") return <span className="text-green-600 text-xs flex items-center gap-1"><CheckCircle className="h-3 w-3" />{t("common.available")}</span>;
    if (usernameStatus === "taken") return <span className="text-destructive text-xs flex items-center gap-1"><XCircle className="h-3 w-3" />{t("common.taken")}</span>;
    return <span className="text-muted-foreground text-xs">{t("auth.username_hint")}</span>;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sidebar to-sidebar/80 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-sidebar-primary flex items-center justify-center shadow-lg">
            <LayoutDashboard className="h-7 w-7 text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-bold text-white tracking-tight">{lang === "ar" ? "مسار" : "Masar"}</h1>
            <p className="text-sidebar-foreground/60 text-sm mt-1">{t("auth.system")}</p>
          </div>
        </div>

        <Card className="border-0 shadow-2xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">{t("auth.register")}</CardTitle>
            <CardDescription>{t("auth.register_subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>{t("auth.account_type")}</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountType("manager")}
                    data-testid="select-account-manager"
                    className={cn(
                      "flex flex-col items-start gap-1 p-3 rounded-lg border-2 text-start transition-all",
                      accountType === "manager"
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center gap-2 w-full">
                      <Building2 className={cn("h-4 w-4", accountType === "manager" ? "text-primary" : "text-muted-foreground")} />
                      <span className="text-sm font-semibold">{t("auth.account_manager")}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{t("auth.account_manager_desc")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType("member")}
                    data-testid="select-account-member"
                    className={cn(
                      "flex flex-col items-start gap-1 p-3 rounded-lg border-2 text-start transition-all",
                      accountType === "member"
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center gap-2 w-full">
                      <UserCircle className={cn("h-4 w-4", accountType === "member" ? "text-primary" : "text-muted-foreground")} />
                      <span className="text-sm font-semibold">{t("auth.account_member")}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{t("auth.account_member_desc")}</span>
                  </button>
                </div>
              </div>

              {accountType === "manager" && (
                <div className="space-y-2">
                  <Label htmlFor="companyName">{t("auth.company_name")}</Label>
                  <Input
                    id="companyName"
                    type="text"
                    placeholder={t("auth.company_name_placeholder")}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    data-testid="input-company-name"
                  />
                </div>
              )}

              {accountType === "member" && (
                <div className="flex items-start gap-2 p-3 rounded-md bg-muted/60 border border-border text-xs text-muted-foreground">
                  <Info className="h-4 w-4 mt-0.5 flex-shrink-0 text-primary" />
                  <span>{t("auth.member_invite_note")}</span>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="name">{t("auth.fullname")}</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder={t("auth.name_placeholder")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="username">{t("auth.username")}</Label>
                <div className="relative">
                  <span className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm select-none">@</span>
                  <Input
                    id="username"
                    type="text"
                    placeholder="your.username"
                    value={username}
                    onChange={(e) => handleUsernameChange(e.target.value)}
                    required
                    dir="ltr"
                    className="ps-7 text-start"
                    autoComplete="username"
                  />
                </div>
                <div className="flex justify-end">{usernameHint()}</div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">{t("auth.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder={t("auth.email_placeholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  dir="ltr"
                  className="text-left"
                  autoComplete="email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t("auth.password")}</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder={t("auth.pass_placeholder")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  dir="ltr"
                  autoComplete="new-password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">{t("auth.confirm_password")}</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder={t("auth.confirm_placeholder")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  dir="ltr"
                  autoComplete="new-password"
                />
              </div>

              {error && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg border border-destructive/20">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading || usernameStatus === "taken" || usernameStatus === "checking"}>
                {loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin me-2" />{t("auth.creating")}</>
                ) : t("auth.register")}
              </Button>
            </form>

            <div className="mt-4 text-center text-sm text-muted-foreground">
              {t("auth.have_account")}{" "}
              <Link href="/login" className="text-sidebar-primary font-medium hover:underline">
                {t("auth.sign_in")}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
