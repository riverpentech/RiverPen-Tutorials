"use client";

import { useServerQuery, useMutation, useQueryClient, useNavigate } from "@/lib/legacy-api-compat";
import { Bell, CheckCheck } from "lucide-react";
import { listMyNotifications, markNotificationsRead } from "@/files/engagement.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

export default function NotificationsPage() {
  const { data, isLoading } = useServerQuery(listMyNotifications, ["notifications"]);
  const markRead = markNotificationsRead;
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: (payload) => markRead({ data: payload }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const openNotification = (notification) => {
    if (!notification.read) mutation.mutate({ notificationId: notification.id });
    if (notification.link) navigate({ to: notification.link });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Enrolments, payments, grades and replies land here."
        actions={
          data?.unread > 0 && (
            <Button size="sm" variant="outline" onClick={() => mutation.mutate({ all: true })}>
              <CheckCheck className="mr-1 h-3.5 w-3.5" /> Mark all read
            </Button>
          )
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading notifications" />
      ) : !data?.items?.length ? (
        <EmptyState title="Nothing new" description="You will be notified here when something needs your attention." />
      ) : (
        <div className="space-y-2">
          {data.items.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => openNotification(notification)}
              className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors ${notification.read ? "border-border/70 bg-card" : "border-primary/20 bg-primary/5"
                }`}
            >
              <Bell className={`mt-0.5 h-4 w-4 shrink-0 ${notification.read ? "text-muted-foreground" : "text-primary"}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{notification.title}</p>
                {notification.body && <p className="mt-0.5 text-sm text-muted-foreground">{notification.body}</p>}
                <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(notification.created_date)}</p>
              </div>
              {!notification.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}