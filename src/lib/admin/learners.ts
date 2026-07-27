import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";
import { getContentGraph, getDlcGraph } from "@/lib/content";
import { isOnline } from "@/lib/presence";

// Admin dashboard data (docs/DESIGN.md §59.6). Server-only.

export type AdminGateResult =
  | { ok: true; userId: string; email: string | null }
  | { ok: false; status: 401 | 403 };

/**
 * The 401-then-403 gate every admin route/page repeats (§26.5 precedent):
 * not signed in => 401, signed in but not in `ADMIN_EMAILS` => 403. Extracted
 * here so a new admin endpoint can't accidentally ship with only half of it.
 */
export async function requireAdmin(): Promise<AdminGateResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, status: 401 };
  if (!isAdminEmail(session.user.email)) return { ok: false, status: 403 };
  return { ok: true, userId: session.user.id, email: session.user.email ?? null };
}

export interface LearnerRow {
  id: string;
  name: string | null;
  email: string | null;
  track: "A" | "B" | null;
  xp: number;
  online: boolean;
  lastSeenAt: string | null;
  /** Module the learner is on right now (from presence), with its title resolved. */
  currentModuleId: string | null;
  currentModuleTitle: string | null;
  completedModules: number;
  inProgressModules: number;
  badgeCount: number;
  failedCheckpoints: number;
  /** % of ALL modules in the app (main planets + DLC) completed. */
  completionPercent: number;
  createdAt: string;
}

/** Title lookup across main planets AND DLC — presence can point at either. */
export function buildModuleTitleIndex(): Map<string, string> {
  const index = new Map<string, string>();
  for (const graph of [getContentGraph(), getDlcGraph()]) {
    for (const planet of graph) {
      for (const level of planet.levels) {
        for (const mod of level.modules) {
          index.set(mod.id, `${mod.id} — ${mod.title}`);
        }
      }
    }
  }
  return index;
}

export function countAllModules(): number {
  let total = 0;
  for (const graph of [getContentGraph(), getDlcGraph()]) {
    for (const planet of graph) {
      for (const level of planet.levels) {
        total += level.modules.length;
      }
    }
  }
  return total;
}

export async function listLearners(now: Date = new Date()): Promise<LearnerRow[]> {
  const moduleTitles = buildModuleTitleIndex();
  const totalModules = countAllModules();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      track: true,
      xp: true,
      lastSeenAt: true,
      lastSeenModuleId: true,
      createdAt: true,
      _count: { select: { badges: true } },
      progress: { select: { status: true } },
      checkpoints: { select: { passed: true } },
    },
  });

  return users.map((u) => {
    const completedModules = u.progress.filter((p) => p.status === "COMPLETED").length;
    const inProgressModules = u.progress.filter((p) => p.status === "IN_PROGRESS").length;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      track: u.track,
      xp: u.xp,
      online: isOnline(u.lastSeenAt, now),
      lastSeenAt: u.lastSeenAt ? u.lastSeenAt.toISOString() : null,
      currentModuleId: u.lastSeenModuleId,
      // A presence id with no title means content was renamed/removed since —
      // show the raw id rather than pretending we know nothing.
      currentModuleTitle: u.lastSeenModuleId ? (moduleTitles.get(u.lastSeenModuleId) ?? u.lastSeenModuleId) : null,
      completedModules,
      inProgressModules,
      badgeCount: u._count.badges,
      failedCheckpoints: u.checkpoints.filter((c) => !c.passed).length,
      completionPercent: totalModules === 0 ? 0 : Math.round((completedModules / totalModules) * 100),
      createdAt: u.createdAt.toISOString(),
    };
  });
}
