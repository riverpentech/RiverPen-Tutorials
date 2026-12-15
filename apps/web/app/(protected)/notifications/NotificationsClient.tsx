"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { listMyNotifications, markNotificationsRead } from "@/files/engagement.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { toast } from "@/lib/notifications";
import { useAuth } from "@/lib/auth-context";
import { useRef } from "react";

export default function NotificationsClient() {
  const { user, isLoadingAuth } = useAuth();
  const { data, isLoading, error, refetch } = useClientQuery(listMyNotifications, ["notifications", user?.id], undefined, { enabled: Boolean(user?.id) });
  const markRead = markNotificationsRead;
  const queryClient = useQueryClient();
  const router = useRouter();
  const pendingReads = useRef(new Set<string>());

  const mutation = useMutation({
    mutationFn: (payload) => markRead({ data: payload }),
    onSuccess: (_result, payload) => {
      if (user?.id) queryClient.invalidateQueries({ queryKey: ["notifications", user.id] });
      if (user?.id) queryClient.invalidateQueries({ queryKey: ["notification-indicator", user.id] });
      if (payload.all) toast.success("All notifications marked as read.");
    },
    onError: (error) => toast.error(error.message || "Notifications could not be marked as read."),
  });

  const markOnce = (key: string, payload: { all?: boolean; notificationId?: string }) => {
    if (pendingReads.current.has(key)) return;
    pendingReads.current.add(key);
    void mutation.mutateAsync(payload).catch(() => undefined).finally(() => pendingReads.current.delete(key));
  };

  const openNotification = (notification) => {
    if (!notification.read) markOnce(`${user?.id}:${notification.id}`, { notificationId: notification.id });
    if (notification.link?.startsWith("/") && !notification.link.startsWith("//")) {
      router.push(notification.link);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Enrolments, payments, grades and replies land here."
        actions={
          data?.unread > 0 && (
            <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => markOnce(`${user?.id}:all`, { all: true })}>
              <CheckCheck className="mr-1 h-3.5 w-3.5" /> Mark all read
            </Button>
          )
        }
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <p>{data ? "Could not refresh notifications. Showing the last loaded inbox." : "Could not load notifications."}</p>
          <Button size="sm" variant="outline" onClick={() => void refetch().catch(() => undefined)}>Try again</Button>
        </div>
      )}
      {isLoadingAuth || isLoading ? (
        <LoadingBlock label="Loading notifications" />
      ) : !data ? null : !data.items?.length ? (
        <EmptyState title="Nothing new" description="Explore other modules we'll let you know." />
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
                <span className="sr-only">{notification.read ? "Read" : "Unread"}</span>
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
