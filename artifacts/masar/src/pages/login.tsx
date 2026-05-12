import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link, useLocation } from "wouter";
import { Loader2, LayoutDashboard, Languages } from "lucide-react";

export function Login() {
  const { login } = useAuth();
  const { t, lang, setLang } = useLanguage();
  const toggleLang = () => setLang(lang === "ar" ? "en" : "ar");
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const u = await login(email, password);
      navigate(!u.companyId ? "/companies" : (u.role === "manager" ? "/" : "/activity"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ في تسجيل الدخول");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sidebar to-sidebar/80 p-4 relative">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={toggleLang}
        className="absolute top-4 end-4 text-white hover:bg-white/10 gap-1.5"
        data-testid="button-toggle-language"
        aria-label="Toggle language"
      >
        <Languages className="h-4 w-4" />
        <span className="text-xs font-medium">{lang === "ar" ? "EN" : "AR"}</span>
      </Button>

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
            <CardTitle className="text-xl">{t("auth.login")}</CardTitle>
            <CardDescription>{t("auth.login_subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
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
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  dir="ltr"
                  autoComplete="current-password"
                />
              </div>

              {error && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg border border-destructive/20">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin me-2" />{t("auth.signing_in")}</>
                ) : t("auth.login")}
              </Button>
            </form>

            <div className="mt-4 text-center text-sm text-muted-foreground">
              {t("auth.no_account")}{" "}
              <Link href="/register" className="text-sidebar-primary font-medium hover:underline">
                {t("auth.create_account")}
              </Link>
            </div>

          </CardContent>
        </Card>
      </div>
    </div>
  );
}
