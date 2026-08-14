"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Bell,
  HelpCircle,
  LogOut,
  Map as MapIcon,
  MessagesSquare,
  Puzzle,
  Settings as SettingsIcon,
  Shield,
  User as UserIcon,
} from "lucide-react";

import { useProgressState } from "@/lib/api/progress-state";
import { useHeartbeat } from "@/lib/api/social";
import { useT } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/dictionaries";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LanguageToggle } from "./language-toggle";
import { XpBar } from "./xp-bar";

// Labels go through `useT()` (docs/DESIGN.md §50.3) — nav is in-scope for the
// first pass of bilingual UI chrome. `HelpCircle` link sits before "Cài đặt"
// per §50.2. Notifications/rooms added in §59.7.
const LINKS: { href: string; labelKey: TranslationKey; icon: typeof MapIcon }[] = [
  { href: "/map", labelKey: "nav.map", icon: MapIcon },
  { href: "/dlc", labelKey: "nav.dlc", icon: Puzzle },
  { href: "/profile", labelKey: "nav.profile", icon: UserIcon },
  { href: "/help", labelKey: "nav.help", icon: HelpCircle },
  { href: "/settings", labelKey: "nav.settings", icon: SettingsIcon },
];

export function GameNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();
  // Shares the exact same `["progress-state"]` query (+ `QueryClient`
  // instance from `GameLayout`) as the map/planet/module pages — no extra
  // network cost beyond what those pages already pay, and it stays in sync
  // with them (e.g. right after `ModulePlayerClient` invalidates the query on
  // submit). §15.3 DESIGN.md: XP bar shown on every `(game)` page, not just
  // `/map`, so it lives here rather than on any single page.
  const { data } = useProgressState();
  // §59.3: the ONE heartbeat for the whole app lives here — `GameNav` is the
  // only component mounted on every `(game)` page, so presence + unread badges
  // cost exactly one request per 25s tick no matter which page is open.
  const { data: heartbeat } = useHeartbeat();
  const { t } = useT();

  const unreadNotifications = heartbeat?.unreadNotifications ?? 0;
  const unreadRooms = heartbeat?.rooms.reduce((sum, room) => sum + room.unread, 0) ?? 0;

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-board/85 px-4 py-3 backdrop-blur sm:px-8">
      {/* Machine-facing chrome is mono on this board (docs/DESIGN.md §60), and the
          wordmark is the most machine-facing label there is. The signal dot is a
          power LED for the app itself. */}
      <Link href="/map" className="flex items-center gap-2 font-mono text-base font-semibold text-ink">
        <span className="size-2 rounded-full bg-signal shadow-[0_0_10px_2px_rgba(34,211,238,0.6)]" aria-hidden />
        qe-learner
      </Link>
      {data ? <XpBar xp={data.xp} compact className="order-3 basis-full sm:order-none sm:basis-auto" /> : null}
      {/* `flex-wrap` + icon-only labels below `sm`: 5 links + 2 toggles +
          logout with full text needs ~610px, wider than any phone viewport
          — without shrinking, this row forced the whole page to overflow
          horizontally on every `(game)` screen (confirmed via
          `document.documentElement.scrollWidth` at 390px viewport: 626px). */}
      <nav aria-label="Điều hướng chính" className="flex flex-wrap items-center gap-1">
        {LINKS.map(({ href, labelKey, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={t(labelKey)}
            className={cn(
              buttonVariants({ variant: pathname?.startsWith(href) ? "secondary" : "ghost", size: "sm" }),
              "gap-1.5"
            )}
          >
            <Icon className="size-4" aria-hidden />
            <span className="hidden sm:inline">{t(labelKey)}</span>
          </Link>
        ))}

        {/* Notifications — count badge, no blink: the bell is a list you check,
            not something that needs to grab attention mid-lesson. */}
        <Link
          href="/notifications"
          aria-label={
            unreadNotifications > 0
              ? `${t("nav.notifications")} (${unreadNotifications})`
              : t("nav.notifications")
          }
          className={cn(
            buttonVariants({ variant: pathname?.startsWith("/notifications") ? "secondary" : "ghost", size: "sm" }),
            "relative gap-1.5"
          )}
        >
          <Bell className="size-4" aria-hidden />
          <span className="hidden sm:inline">{t("nav.notifications")}</span>
          {unreadNotifications > 0 ? (
            <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
              {unreadNotifications > 99 ? "99+" : unreadNotifications}
            </span>
          ) : null}
        </Link>

        {/* Rooms — BLINKS on unread (§59.5, explicit user request). The blink is
            `.qe-blink` (globals.css), which is disabled under
            `prefers-reduced-motion`; the count dot stays visible either way, so
            the signal never depends on animation alone. */}
        <Link
          href="/rooms"
          aria-label={unreadRooms > 0 ? `${t("nav.rooms")} (${unreadRooms})` : t("nav.rooms")}
          className={cn(
            buttonVariants({ variant: pathname?.startsWith("/rooms") ? "secondary" : "ghost", size: "sm" }),
            "relative gap-1.5",
            unreadRooms > 0 && "qe-blink text-primary"
          )}
        >
          <MessagesSquare className="size-4" aria-hidden />
          <span className="hidden sm:inline">{t("nav.rooms")}</span>
          {unreadRooms > 0 ? (
            <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
              {unreadRooms > 99 ? "99+" : unreadRooms}
            </span>
          ) : null}
        </Link>

        {/* Admin entry point — rendered only for `ADMIN_EMAILS` (prop from the
            server layout, §59.7). The pages/routes re-check `isAdminEmail`
            server-side, so hiding the link is convenience, not the gate. */}
        {isAdmin ? (
          <Link
            href="/admin"
            aria-label={t("nav.admin")}
            className={cn(
              buttonVariants({ variant: pathname?.startsWith("/admin") ? "secondary" : "ghost", size: "sm" }),
              "gap-1.5"
            )}
          >
            <Shield className="size-4" aria-hidden />
            <span className="hidden sm:inline">{t("nav.admin")}</span>
          </Link>
        ) : null}

        <LanguageToggle />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => signOut({ callbackUrl: "/" })}
          aria-label={t("nav.logout")}
          className="gap-1.5"
        >
          <LogOut className="size-4" aria-hidden />
          <span className="hidden sm:inline">{t("nav.logout")}</span>
        </Button>
      </nav>
    </header>
  );
}
