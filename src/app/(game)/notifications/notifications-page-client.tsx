"use client";

import { NotificationList } from "@/components/notifications/notification-list";
import { useT } from "@/lib/i18n/context";

// Client half of `/notifications` — the page shell needs `useT()` (client
// context, §50.3), so the server component stays a thin wrapper.
export function NotificationsPageClient() {
  const { t } = useT();
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header>
        <p className="silkscreen">Hộp thư</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">{t("notifications.title")}</h1>
        <p className="text-ink-dim">{t("notifications.subtitle")}</p>
      </header>
      <NotificationList />
    </div>
  );
}
