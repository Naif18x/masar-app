import { useState, useRef, useEffect } from "react";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Loader2, Camera, User, Mail, Lock, CheckCircle, AtSign, XCircle, AlertTriangle } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

function SuccessBanner({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 bg-green-50 text-green-700 border border-green-200 text-sm p-3 rounded-lg">
      <CheckCircle className="h-4 w-4 flex-shrink-0" />
      {message}
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg border border-destructive/20">
      {message}
    </div>
  );
}

export function Profile() {
  const { user, updateProfile, updatePassword, logout } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      setDeleteError(t("profile.delete_password_required"));
      return;
    }
    setDeleteLoading(true);
    setDeleteError("");
    try {
      await apiFetch("/api/auth/account", {
        method: "DELETE",
        body: JSON.stringify({ password: deletePassword }),
      });
      toast({ title: t("profile.delete_success") });
      setDeleteOpen(false);
      try { await logout(); } catch {}
      setLocation("/login");
    } catch (err: any) {
      setDeleteError(err?.message || t("profile.delete_error"));
    } finally {
      setDeleteLoading(false);
    }
  };
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatarUrl ?? null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const usernameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleUsernameChange = (val: string) => {
    setUsername(val);
    const clean = val.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (!clean || clean === user?.username) { setUsernameStatus("idle"); return; }
    if (clean.length < 3) { setUsernameStatus("invalid"); return; }
    setUsernameStatus("checking");
    if (usernameTimer.current) clearTimeout(usernameTimer.current);
    usernameTimer.current = setTimeout(async () => {
      try {
        const d = await apiFetch(`/api/auth/check-username?username=${encodeURIComponent(clean)}`) as { available: boolean };
        setUsernameStatus(d.available ? "available" : "taken");
      } catch { setUsernameStatus("idle"); }
    }, 400);
  };

  useEffect(() => () => { if (usernameTimer.current) clearTimeout(usernameTimer.current); }, []);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const displayAvatar = avatarPreview;
  const initial = (user?.name ?? "?").charAt(0).toUpperCase();

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setProfileError(t("profile.error_file_size"));
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setAvatarPreview(ev.target?.result as string);
      setProfileError("");
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    setProfileLoading(true);
    if (usernameStatus === "taken") { setProfileError(t("profile.error_username_taken")); setProfileLoading(false); return; }
    try {
      await updateProfile({
        name: name.trim() || undefined,
        email: email.trim() || undefined,
        avatarUrl: avatarPreview ?? undefined,
        username: username.trim() || undefined,
      });
      setProfileSuccess(t("profile.success"));
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : t("profile.error_update"));
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (newPassword !== confirmPassword) {
      setPasswordError(t("profile.error_pass_no_match"));
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError(t("profile.error_pass_short"));
      return;
    }

    setPasswordLoading(true);
    try {
      await updatePassword(currentPassword, newPassword);
      setPasswordSuccess(t("profile.pass_success"));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : t("profile.error_pass_change"));
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("profile.title")}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t("profile.subtitle")}</p>
      </div>

      {/* Profile Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">{t("profile.personal_info")}</CardTitle>
          </div>
          <CardDescription>{t("profile.personal_desc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleProfileSubmit} className="space-y-6">
            {/* Avatar Section */}
            <div className="flex items-center gap-5">
              <div className="relative group">
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt={user?.name ?? ""}
                    className="w-20 h-20 rounded-full object-cover border-2 border-border"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full border-2 border-border bg-muted flex items-center justify-center text-2xl font-semibold text-muted-foreground select-none">
                    {initial}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 w-20 h-20 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Camera className="h-5 w-5 text-white" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageChange}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="h-4 w-4 me-2" />
                  {t("profile.change_photo")}
                </Button>
                {avatarPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setAvatarPreview(null)}
                  >
                    {t("profile.remove_photo")}
                  </Button>
                )}
                <p className="text-xs text-muted-foreground">{t("profile.photo_hint")}</p>
              </div>
            </div>

            <Separator />

            {/* Name, Username & Email */}
            <div className="grid gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">{t("profile.fullname")}</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("auth.name_placeholder")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="username" className="flex items-center gap-1">
                  <AtSign className="h-3.5 w-3.5" />
                  {t("profile.username_label")}
                </Label>
                <div className="relative">
                  <span className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm select-none">@</span>
                  <Input
                    id="username"
                    value={username}
                    onChange={(e) => handleUsernameChange(e.target.value)}
                    placeholder="your_username"
                    dir="ltr"
                    className="ps-7 text-left"
                  />
                </div>
                <div className="flex justify-end text-xs">
                  {usernameStatus === "checking" && <span className="text-muted-foreground flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />{t("common.checking")}</span>}
                  {usernameStatus === "available" && <span className="text-green-600 flex items-center gap-1"><CheckCircle className="h-3 w-3" />{t("common.available")}</span>}
                  {usernameStatus === "taken" && <span className="text-destructive flex items-center gap-1"><XCircle className="h-3 w-3" />{t("common.taken")}</span>}
                  {usernameStatus === "invalid" && <span className="text-muted-foreground">{t("auth.username_hint")}</span>}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t("profile.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  dir="ltr"
                  className="text-left"
                />
              </div>
            </div>

            {profileSuccess && <SuccessBanner message={profileSuccess} />}
            {profileError && <ErrorBanner message={profileError} />}

            <div className="flex justify-start">
              <Button type="submit" disabled={profileLoading}>
                {profileLoading ? (
                  <><Loader2 className="h-4 w-4 animate-spin me-2" />{t("profile.saving")}</>
                ) : t("common.save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Password Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">{t("profile.change_password")}</CardTitle>
          </div>
          <CardDescription>{t("profile.password_desc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">{t("profile.current_pass")}</Label>
              <Input
                id="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">{t("profile.new_pass")}</Label>
              <Input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("profile.pass_placeholder")}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{t("profile.confirm_pass")}</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("profile.confirm_placeholder")}
                dir="ltr"
                required
              />
            </div>

            {passwordSuccess && <SuccessBanner message={passwordSuccess} />}
            {passwordError && <ErrorBanner message={passwordError} />}

            <div className="flex justify-start">
              <Button type="submit" disabled={passwordLoading}>
                {passwordLoading ? (
                  <><Loader2 className="h-4 w-4 animate-spin me-2" />{t("profile.changing")}</>
                ) : t("profile.change_password")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Account Info */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">{t("profile.account_info")}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm">
            <div className="flex justify-between items-center py-2 border-b">
              <dt className="text-muted-foreground">{t("profile.role")}</dt>
              <dd className="font-medium">
                {user?.role === "manager" ? t("common.role_manager") : t("common.member")}
              </dd>
            </div>
            <div className="flex justify-between items-center py-2">
              <dt className="text-muted-foreground">{t("profile.account_id")}</dt>
              <dd className="font-mono text-xs text-muted-foreground">#{user?.id}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-destructive/40">
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <CardTitle className="text-lg text-destructive">{t("profile.danger_zone")}</CardTitle>
          </div>
          <CardDescription>{t("profile.delete_desc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog open={deleteOpen} onOpenChange={(o) => { setDeleteOpen(o); if (!o) { setDeletePassword(""); setDeleteError(""); } }}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" data-testid="button-delete-account">
                {t("profile.delete_account")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("profile.delete_confirm_title")}</AlertDialogTitle>
                <AlertDialogDescription>{t("profile.delete_confirm_desc")}</AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-2">
                <Label htmlFor="deletePassword">{t("profile.current_password")}</Label>
                <Input
                  id="deletePassword"
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  dir="ltr"
                  data-testid="input-delete-password"
                />
                {deleteError && <ErrorBanner message={deleteError} />}
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleteLoading}>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deleteLoading}
                  onClick={(e) => { e.preventDefault(); handleDeleteAccount(); }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  data-testid="button-confirm-delete-account"
                >
                  {deleteLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("profile.delete_account")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
