"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  HelpCircle,
  LogOut,
  Map as MapIcon,
  Puzzle,
  Settings as SettingsIcon,
  User as UserIcon,
} from "lucide-react";

import { useProgressState } from "@/lib/api/progress-state";
import { useT } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/dictionaries";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LanguageToggle } from "./language-toggle";
import { ThemeToggle } from "./theme-toggle";
import { XpBar } from "./xp-bar";

// Labels go through `useT()` (docs/DESIGN.md §50.3) — nav is in-scope for the
// first pass of bilingual UI chrome. `HelpCircle` link sits before "Cài đặt"
// per §50.2.
const LINKS: { href: string; labelKey: TranslationKey; icon: typeof MapIcon }[] = [
  { href: "/map", labelKey: "nav.map", icon: MapIcon },
  { href: "/dlc", labelKey: "nav.dlc", icon: Puzzle },
  { href: "/profile", labelKey: "nav.profile", icon: UserIcon },
  { href: "/help", labelKey: "nav.help", icon: HelpCircle },
  { href: "/settings", labelKey: "nav.settings", icon: SettingsIcon },
];

export function GameNav() {
  const pathname = usePathname();
  // Shares the exact same `["progress-state"]` query (+ `QueryClient`
  // instance from `GameLayout`) as the map/planet/module pages — no extra
  // network cost beyond what those pages already pay, and it stays in sync
  // with them (e.g. right after `ModulePlayerClient` invalidates the query on
  // submit). §15.3 DESIGN.md: XP bar shown on every `(game)` page, not just
  // `/map`, so it lives here rather than on any single page.
  const { data } = useProgressState();
  const { t } = useT();

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/80 px-4 py-3 backdrop-blur sm:px-8">
      <Link href="/map" className="font-heading text-lg font-semibold">
        QE-Learner
      </Link>
      {data ? <XpBar xp={data.xp} compact className="order-3 basis-full sm:order-none sm:basis-auto" /> : null}
      <nav aria-label="Điều hướng chính" className="flex items-center gap-1">
        {LINKS.map(({ href, labelKey, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              buttonVariants({ variant: pathname?.startsWith(href) ? "secondary" : "ghost", size: "sm" }),
              "gap-1.5"
            )}
          >
            <Icon className="size-4" aria-hidden />
            {t(labelKey)}
          </Link>
        ))}
        <LanguageToggle />
        <ThemeToggle />
        <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: "/" })} className="gap-1.5">
          <LogOut className="size-4" aria-hidden />
          {t("nav.logout")}
        </Button>
      </nav>
    </header>
  );
}
