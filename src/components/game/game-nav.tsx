"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, Map as MapIcon, Puzzle, Settings as SettingsIcon, User as UserIcon } from "lucide-react";

import { useProgressState } from "@/lib/api/progress-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { XpBar } from "./xp-bar";

const LINKS = [
  { href: "/map", label: "Bản đồ", icon: MapIcon },
  { href: "/dlc", label: "DLC", icon: Puzzle },
  { href: "/profile", label: "Hồ sơ", icon: UserIcon },
  { href: "/settings", label: "Cài đặt", icon: SettingsIcon },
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

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/80 px-4 py-3 backdrop-blur sm:px-8">
      <Link href="/map" className="font-heading text-lg font-semibold">
        QE-Learner
      </Link>
      {data ? <XpBar xp={data.xp} compact className="order-3 basis-full sm:order-none sm:basis-auto" /> : null}
      <nav aria-label="Điều hướng chính" className="flex items-center gap-1">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              buttonVariants({ variant: pathname?.startsWith(href) ? "secondary" : "ghost", size: "sm" }),
              "gap-1.5"
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        ))}
        <ThemeToggle />
        <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: "/" })} className="gap-1.5">
          <LogOut className="size-4" aria-hidden />
          Đăng xuất
        </Button>
      </nav>
    </header>
  );
}
