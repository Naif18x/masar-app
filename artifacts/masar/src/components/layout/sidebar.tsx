import React, { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  FolderKanban, 
  CheckSquare, 
  Users, 
  UserCircle, 
  Bell,
  Mail,
  Building2,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  LogOut,
  Globe,
  ClipboardCheck,
  Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useListNotifications } from "@workspace/api-client-react";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function Sidebar() {
  const [location] = useLocation();
  const [collapsed, setCollapsed] = React.useState(false);
  const { data: notifications } = useListNotifications();
  const { user, logout, hasPermission } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const [pendingInvites, setPendingInvites] = useState(0);
  
  const unreadCount = notifications?.filter(n => !n.isRead).length || 0;

  useEffect(() => {
    if (!user) return;
    apiFetch("/api/invitations/incoming")
      .then((d: unknown) => {
        const arr = d as Array<{ status: string }>;
        setPendingInvites(arr.filter((i) => i.status === "pending").length);
      })
      .catch(() => {});
  }, [user]);

  const isManager = user?.role === "manager";

  type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; badge?: number };
  const canViewDashboard = hasPermission("view_dashboard");
  // Grouped sections — rendered with thin dividers between them.
  const navGroups: NavItem[][] = [
    canViewDashboard ? [{ href: "/", label: t("nav.dashboard"), icon: LayoutDashboard }] : [],
    !isManager ? [{ href: "/activity", label: t("nav.activity"), icon: Sparkles }] : [],
    [
      ...(isManager ? [{ href: "/companies", label: t("nav.companies"), icon: Building2 }] : []),
      { href: "/projects", label: t("nav.projects"), icon: FolderKanban },
    ],
    [
      { href: "/tasks", label: t("nav.tasks"), icon: CheckSquare },
      { href: "/teams", label: t("nav.teams"), icon: Users },
    ],
    [
      ...(isManager ? [{ href: "/review-queue", label: t("nav.review_queue"), icon: ClipboardCheck }] : []),
      { href: "/notifications", label: t("nav.notifications"), icon: Bell, badge: unreadCount },
    ],
    [
      { href: "/users", label: t("nav.users"), icon: UserCircle },
      { href: "/invitations", label: t("nav.invitations"), icon: Mail, badge: pendingInvites },
    ],
  ].filter(g => g.length > 0);

  const avatarUrl = user?.avatarUrl ?? null;

  return (
    <div className={cn(
      "flex flex-col bg-sidebar text-sidebar-foreground border-e border-sidebar-border transition-all duration-300 z-10",
      collapsed ? "w-[72px]" : "w-64"
    )}>
      <div className="h-16 flex items-center justify-between px-4 border-b border-sidebar-border">
        {!collapsed && (
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-sidebar-primary-foreground">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-primary-foreground">
              M
            </div>
            MASAR
          </div>
        )}
        {collapsed && (
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-primary-foreground font-bold mx-auto">
            M
          </div>
        )}
        <Button 
          variant="ghost" 
          size="icon" 
          className={cn("text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground", collapsed && "hidden")}
          onClick={() => setCollapsed(true)}
        >
          <PanelLeftClose className="h-5 w-5" />
        </Button>
      </div>

      <div className="p-4 flex-1">
        <Button 
          variant="ghost" 
          size="icon" 
          className={cn("text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground w-full mb-4", !collapsed && "hidden")}
          onClick={() => setCollapsed(false)}
        >
          <PanelLeftOpen className="h-5 w-5" />
        </Button>

        {!collapsed && (
          <div className="relative mb-6">
            <Search className={cn("absolute top-2.5 h-4 w-4 text-sidebar-foreground/50", lang === "ar" ? "right-2.5" : "left-2.5")} />
            <Input 
              placeholder={t("nav.search")}
              className={cn("bg-sidebar-accent/50 border-sidebar-border text-sidebar-foreground placeholder:text-sidebar-foreground/50 focus-visible:ring-sidebar-ring", lang === "ar" ? "pr-9" : "pl-9")}
            />
          </div>
        )}

        <nav>
          {navGroups.map((group, gi) => (
            <div key={gi}>
              {gi > 0 && (
                <div className="my-2 border-t border-sidebar-border/60" />
              )}
              <div className="space-y-1">
                {group.map((item) => {
                  const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
                  return (
                    <Link key={item.href} href={item.href}>
                      <div
                        className={cn(
                          "flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors group relative",
                          isActive
                            ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium shadow-sm"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                          collapsed && "justify-center px-0"
                        )}
                      >
                        <item.icon className={cn("h-5 w-5 flex-shrink-0", isActive ? "text-sidebar-primary-foreground" : "text-sidebar-foreground/60 group-hover:text-sidebar-accent-foreground")} />
                        {!collapsed && (
                          <span className="flex-1 text-sm">{item.label}</span>
                        )}
                        {!collapsed && item.badge != null && item.badge > 0 && (
                          <span className="bg-destructive text-destructive-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                            {item.badge}
                          </span>
                        )}
                        {collapsed && item.badge != null && item.badge > 0 && (
                          <span className="absolute top-1 end-1 w-2 h-2 rounded-full bg-destructive" />
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Language toggle */}
      <div className={cn(
        "px-4 py-2 border-t border-sidebar-border",
        collapsed ? "flex justify-center" : "flex items-center gap-2"
      )}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                onClick={() => setLang(lang === "ar" ? "en" : "ar")}
              >
                <Globe className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {lang === "ar" ? "English" : "العربية"}
            </TooltipContent>
          </Tooltip>
        ) : (
          <>
            <Globe className="h-4 w-4 text-sidebar-foreground/40 flex-shrink-0" />
            <div className="flex gap-1 flex-1">
              <button
                onClick={() => setLang("ar")}
                className={cn(
                  "flex-1 text-xs py-1 px-2 rounded transition-colors font-medium",
                  lang === "ar"
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
              >
                العربية
              </button>
              <button
                onClick={() => setLang("en")}
                className={cn(
                  "flex-1 text-xs py-1 px-2 rounded transition-colors font-medium",
                  lang === "en"
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
              >
                English
              </button>
            </div>
          </>
        )}
      </div>

      {/* User section */}
      <div className="p-4 border-t border-sidebar-border">
        <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link href="/profile" className="block">
                  <div className="w-9 h-9 rounded-full bg-sidebar-accent border border-sidebar-border overflow-hidden flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-sidebar-primary transition-all flex items-center justify-center">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={user?.name ?? "User"} className="w-full h-full object-cover" />
                    ) : (
                      <UserCircle className="w-7 h-7 text-sidebar-foreground/60" />
                    )}
                  </div>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">{user?.name ?? ""}</TooltipContent>
            </Tooltip>
          ) : (
            <>
              <Link href="/profile" className="flex items-center gap-3 flex-1 min-w-0 group">
                <div className="w-9 h-9 rounded-full bg-sidebar-accent border border-sidebar-border overflow-hidden flex-shrink-0 group-hover:ring-2 group-hover:ring-sidebar-primary transition-all flex items-center justify-center">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={user?.name ?? "User"} className="w-full h-full object-cover" />
                  ) : (
                    <UserCircle className="w-7 h-7 text-sidebar-foreground/60" />
                  )}
                </div>
                <div className="flex flex-col overflow-hidden flex-1 min-w-0">
                  <span className="text-sm font-medium text-sidebar-foreground truncate group-hover:text-sidebar-primary transition-colors">{user?.name ?? "..."}</span>
                  <span className="text-xs text-sidebar-foreground/60 truncate" dir="ltr">
                    {user?.username ? `@${user.username}` : user?.email ?? ""}
                  </span>
                </div>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="text-sidebar-foreground/60 hover:text-destructive hover:bg-destructive/10 flex-shrink-0"
                onClick={logout}
                title={t("auth.logout")}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
