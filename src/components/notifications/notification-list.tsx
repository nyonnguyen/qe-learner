"use client";

import Link from "next/link";
import { BellRing, CheckCheck, MessageSquare, Sparkles, Megaphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMarkNotificationRead, useNotifications, type NotificationItem } from "@/lib/api/social";
import { safeInternalHref } from "@/lib/notifications/link";
import { useT } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

// /notifications list (docs/DESIGN.md §59.4).
const ICONS: Record<NotificationItem["type"], typeof BellRing> = {
  ADMIN_MESSAGE: Megaphone,
  RECOMMENDATION: Sparkles,
  SYSTEM: BellRing,
  ROOM_MESSAGE: MessageSquare,
};

export function NotificationList() {
  const { t } = useT();
  const { data, isLoading, isError } = useNotifications();
  const markRead = useMarkNotificationRead();

  if (isLoading) return <p className="text-sm text-muted-foreground">{t("notifications.loading")}</p>;
  if (isError) return <p className="text-sm text-destructive">{t("notifications.loadError")}</p>;

  const notifications = data?.notifications ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {data && data.unread > 0
            ? t("notifications.unreadCount").replace("{count}", String(data.unread))
            : t("notifications.allRead")}
        </p>
        {data && data.unread > 0 ? (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => markRead.mutate({ all: true })}>
            <CheckCheck className="size-4" aria-hidden />
            {t("notifications.markAllRead")}
          </Button>
        ) : null}
      </div>

      {notifications.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {t("notifications.empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {notifications.map((item) => {
            const Icon = ICONS[item.type] ?? BellRing;
            // Re-validated here as well as at the API boundary (§59.4): an
            // unsafe href renders as plain text, never as a clickable link.
            const href = safeInternalHref(item.linkHref);
            const inner = (
              <div className="flex gap-3">
                <Icon
                  className={cn("mt-0.5 size-4 shrink-0", item.read ? "text-muted-foreground" : "text-primary")}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm", item.read ? "font-normal" : "font-semibold")}>{item.title}</p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-muted-foreground">{item.body}</p>
                  <time className="mt-1 block text-xs text-muted-foreground" dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString("vi-VN")}
                  </time>
                </div>
                {!item.read ? (
                  <span
                    className="mt-1 size-2 shrink-0 rounded-full bg-primary"
                    aria-label={t("notifications.unreadDot")}
                  />
                ) : null}
              </div>
            );

            return (
              <li
                key={item.id}
                className={cn(
                  "rounded-lg border p-3 transition",
                  item.read ? "border-border bg-card/40" : "border-primary/40 bg-primary/5"
                )}
              >
                {href ? (
                  <Link
                    href={href}
                    className="block rounded outline-none focus-visible:ring-2 focus-visible:ring-signal"
                    // Opening a recommendation IS reading it — no separate
                    // "mark read" click needed for the common case.
                    onClick={() => {
                      if (!item.read) markRead.mutate({ id: item.id });
                    }}
                  >
                    {inner}
                    <span className="mt-2 inline-block text-xs font-medium text-primary">
                      {t("notifications.openLink")} →
                    </span>
                  </Link>
                ) : (
                  <div>
                    {inner}
                    {!item.read ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        onClick={() => markRead.mutate({ id: item.id })}
                      >
                        {t("notifications.markRead")}
                      </Button>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
