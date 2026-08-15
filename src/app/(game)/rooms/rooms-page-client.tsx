"use client";

import Link from "next/link";
import { MessagesSquare, Settings2, Users } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { useRooms } from "@/lib/api/social";
import { useT } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export function RoomsPageClient({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useT();
  const { data, isLoading, isError } = useRooms();
  const rooms = data?.rooms ?? [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="silkscreen">Kênh thảo luận</p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">{t("rooms.title")}</h1>
          <p className="text-ink-dim">{t("rooms.subtitle")}</p>
        </div>
        {isAdmin ? (
          <Link href="/admin/rooms" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
            <Settings2 className="size-4" aria-hidden />
            {t("rooms.manage")}
          </Link>
        ) : null}
      </header>

      {isLoading ? <p className="text-sm text-muted-foreground">{t("rooms.loading")}</p> : null}
      {isError ? <p className="text-sm text-destructive">{t("rooms.loadError")}</p> : null}

      {!isLoading && rooms.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {/* Learners can't create rooms (§59.8) — say who can, so an empty
              state isn't read as "feature broken". */}
          {t("rooms.emptyList")}
        </p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {rooms.map((room) => (
          <li key={room.id}>
            <Link
              href={`/rooms/${room.id}`}
              className={cn(
                "block rounded-xl border p-4 transition hover:border-primary/50",
                room.unread > 0 ? "border-primary/40 bg-primary/5" : "border-border bg-card/40"
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-medium">
                  <MessagesSquare className="size-4 text-primary" aria-hidden />
                  {room.name}
                </span>
                {room.unread > 0 ? (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                    {room.unread} {t("rooms.newBadge")}
                  </span>
                ) : null}
              </div>
              {room.description ? (
                <p className="mt-1 text-sm text-muted-foreground">{room.description}</p>
              ) : null}
              <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Users className="size-3.5" aria-hidden />
                  {room.memberCount} {t("rooms.members")}
                </span>
                <span>
                  {room.messageCount} {t("rooms.messages")}
                </span>
                {room.lastMessage ? (
                  <span className="truncate">
                    {room.lastMessage.author}: {room.lastMessage.body.slice(0, 60)}
                  </span>
                ) : null}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
