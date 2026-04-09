import { useState, useEffect, useRef } from "react";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link, useLocation } from "wouter";
import { Loader2, LayoutDashboard, CheckCircle, XCircle } from "lucide-react";

export function Register() {
  const { register } = useAuth();
  const [, navigate] = useLocation();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const usernameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleUsernameChange = (val: string) => {
    setUsername(val);
    const clean = val.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (!clean) { setUsernameStatus("idle"); return; }
    if (clean.length < 3) { setUsernameStatus("invalid"); return; }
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
    if (password.length < 6) { setError("كلمة المرور يجب أن تكون 6 أحرف على الأقل"); return; }
    if (usernameStatus === "taken") { setError("اسم المستخدم مأخوذ، جرب اسماً آخر"); return; }
    if (usernameStatus === "invalid") { setError("اسم المستخدم يجب أن يكون 3 أحرف على الأقل"); return; }

    setLoading(true);
    try {
      await register(name, username, email, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ في إنشاء الحساب");
    } finally {
      setLoading(false);
    }
  };

  const usernameHint = () => {
    if (usernameStatus === "checking") return <span className="text-muted-foreground text-xs flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />جاري التحقق...</span>;
    if (usernameStatus === "available") return <span className="text-green-600 text-xs flex items-center gap-1"><CheckCircle className="h-3 w-3" />متاح</span>;
    if (usernameStatus === "taken") return <span className="text-destructive text-xs flex items-center gap-1"><XCircle className="h-3 w-3" />مأخوذ</span>;
    if (usernameStatus === "invalid") return <span className="text-muted-foreground text-xs">3 أحرف على الأقل (a-z, 0-9, _)</span>;
    return <span className="text-muted-foreground text-xs">حروف إنجليزية صغيرة وأرقام وشرطة سفلية فقط</span>;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sidebar to-sidebar/80 p-4" dir="rtl">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-sidebar-primary flex items-center justify-center shadow-lg">
            <LayoutDashboard className="h-7 w-7 text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-bold text-white tracking-tight">مسار</h1>
            <p className="text-sidebar-foreground/60 text-sm mt-1">نظام إدارة المشاريع والفرق</p>
          </div>
        </div>

        <Card className="border-0 shadow-2xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl text-right">إنشاء حساب جديد</CardTitle>
            <CardDescription className="text-right">أنشئ حسابك للانضمام إلى فريق العمل</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-right block">الاسم الكامل</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="محمد أحمد"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="username" className="text-right block">اسم المستخدم</Label>
                <div className="relative">
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm select-none">@</span>
                  <Input
                    id="username"
                    type="text"
                    placeholder="mohammed_ahmed"
                    value={username}
                    onChange={(e) => handleUsernameChange(e.target.value)}
                    required
                    dir="ltr"
                    className="pr-7 text-left"
                    autoComplete="username"
                  />
                </div>
                <div className="flex justify-end">{usernameHint()}</div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-right block">البريد الإلكتروني</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="example@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  dir="ltr"
                  className="text-left"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-right block">كلمة المرور</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="6 أحرف على الأقل"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  dir="ltr"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-right block">تأكيد كلمة المرور</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="أعد كتابة كلمة المرور"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  dir="ltr"
                />
              </div>

              {error && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg text-right border border-destructive/20">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading || usernameStatus === "taken" || usernameStatus === "checking"}>
                {loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin ml-2" />جاري الإنشاء...</>
                ) : "إنشاء الحساب"}
              </Button>
            </form>

            <div className="mt-4 text-center text-sm text-muted-foreground">
              لديك حساب بالفعل؟{" "}
              <Link href="/login" className="text-sidebar-primary font-medium hover:underline">
                تسجيل الدخول
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
