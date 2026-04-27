import { useListNotifications, useMarkNotificationRead, getListNotificationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, CheckCheck, Building2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/language-context";

const typeColors: Record<string, string> = {
  task_assigned: "bg-blue-100 text-blue-700",
  task_updated: "bg-yellow-100 text-yellow-700",
  project_updated: "bg-green-100 text-green-700",
  deadline_reminder: "bg-red-100 text-red-700",
  comment_added: "bg-purple-100 text-purple-700",
};

export function Notifications() {
  const { t } = useLanguage();
  const { data: notifications, isLoading } = useListNotifications();
  const markRead = useMarkNotificationRead();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const typeLabels: Record<string, string> = {
    task_assigned: t("notifications.type_task_assigned"),
    task_updated: t("notifications.type_task_updated"),
    project_updated: t("notifications.type_project_updated"),
    deadline_reminder: t("notifications.type_deadline_reminder"),
    comment_added: t("notifications.type_comment_added"),
  };

  const handleMarkRead = (id: number) => {
    markRead.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
        toast({ title: t("notifications.marked_read") });
      },
    });
  };

  const unreadCount = notifications?.filter(n => !n.isRead).length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">{t("notifications.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {unreadCount > 0
              ? t("notifications.subtitle_unread").replace("{n}", String(unreadCount))
              : t("notifications.subtitle_all_read")}
          </p>
        </div>
        {unreadCount > 0 && (
          <Badge variant="destructive" className="text-sm px-3 py-1">{unreadCount} {t("notifications.new_badge")}</Badge>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : notifications && notifications.length > 0 ? (
        <div className="space-y-2">
          {notifications.sort((a, b) => +!a.isRead - +!b.isRead).map((notification) => (
            <Card
              key={notification.id}
              className={cn("border-border transition-colors", !notification.isRead && "border-primary/30 bg-primary/5")}
              data-testid={`notification-${notification.id}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={cn("w-2 h-2 rounded-full mt-2 flex-shrink-0", notification.isRead ? "bg-muted-foreground/30" : "bg-primary")} />
                    <div>
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="text-sm font-semibold text-foreground">{notification.title}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeColors[notification.type]}`}>
                          {typeLabels[notification.type] ?? notification.type}
                        </span>
                        {notification.companyName && (
                          <Badge variant="outline" className="text-[10px] gap-1 font-normal">
                            <Building2 className="h-2.5 w-2.5" />
                            {notification.companyName}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {notification.actorName && (
                          <span className="font-bold text-foreground">{notification.actorName}</span>
                        )}
                        {notification.actorName ? " — " : ""}
                        {notification.message}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">{format(new Date(notification.createdAt), "dd/MM/yyyy HH:mm")}</p>
                    </div>
                  </div>
                  {!notification.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs flex-shrink-0 text-primary hover:text-primary"
                      onClick={() => handleMarkRead(notification.id)}
                      disabled={markRead.isPending}
                      data-testid={`button-mark-read-${notification.id}`}
                    >
                      <CheckCheck className="h-3.5 w-3.5 me-1" />
                      {t("notifications.mark_read")}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 text-muted-foreground">
          <Bell className="h-12 w-12 mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">{t("notifications.no_notifs")}</p>
        </div>
      )}
    </div>
  );
}
