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
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  LogOut
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useListNotifications } from "@workspace/api-client-react";
import { useAuth, apiFetch } from "@/contexts/auth-context";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function Sidebar() {
  const [location] = useLocation();
  const [collapsed, setCollapsed] = React.useState(false);
  const { data: notifications } = useListNotifications();
  const { user, logout } = useAuth();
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

  const navItems = [
    { href: "/", label: "لوحة التحكم", icon: LayoutDashboard },
    { href: "/projects", label: "المشاريع", icon: FolderKanban },
    { href: "/tasks", label: "المهام", icon: CheckSquare },
    { href: "/teams", label: "الفرق", icon: Users },
    { href: "/users", label: "المستخدمون", icon: UserCircle },
    { href: "/notifications", label: "الإشعارات", icon: Bell, badge: unreadCount },
    { href: "/invitations", label: "الدعوات", icon: Mail, badge: pendingInvites },
  ];

  const avatarUrl = user?.avatarUrl ?? `https://i.pravatar.cc/150?u=${user?.email ?? "user"}`;

  return (
    <div className={cn(
      "flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-300 z-10",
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
            <Search className="absolute right-2.5 top-2.5 h-4 w-4 text-sidebar-foreground/50" />
            <Input 
              placeholder="بحث..." 
              className="pr-9 bg-sidebar-accent/50 border-sidebar-border text-sidebar-foreground placeholder:text-sidebar-foreground/50 focus-visible:ring-sidebar-ring"
            />
          </div>
        )}

        <nav className="space-y-1">
          {navItems.map((item) => {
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
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-destructive" />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-sidebar-border">
        <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link href="/profile" className="block">
                  <div className="w-9 h-9 rounded-full bg-sidebar-accent border border-sidebar-border overflow-hidden flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-sidebar-primary transition-all">
                    <img src={avatarUrl} alt={user?.name ?? "User"} className="w-full h-full object-cover" />
                  </div>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="left">{user?.name ?? ""}</TooltipContent>
            </Tooltip>
          ) : (
            <>
              <Link href="/profile" className="flex items-center gap-3 flex-1 min-w-0 group">
                <div className="w-9 h-9 rounded-full bg-sidebar-accent border border-sidebar-border overflow-hidden flex-shrink-0 group-hover:ring-2 group-hover:ring-sidebar-primary transition-all">
                  <img src={avatarUrl} alt={user?.name ?? "User"} className="w-full h-full object-cover" />
                </div>
                <div className="flex flex-col overflow-hidden flex-1 min-w-0">
                  <span className="text-sm font-medium text-sidebar-foreground truncate group-hover:text-sidebar-primary transition-colors">{user?.name ?? "..."}</span>
                  <span className="text-xs text-sidebar-foreground/60 truncate">
                    {user?.username ? `@${user.username}` : user?.email ?? ""}
                  </span>
                </div>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="text-sidebar-foreground/60 hover:text-destructive hover:bg-destructive/10 flex-shrink-0"
                onClick={logout}
                title="تسجيل الخروج"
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
