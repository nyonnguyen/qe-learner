// ---------------------------------------------------------------------------
// DLC reward/status model (docs/DESIGN.md §46.3/§46.4) — deliberately much
// simpler than the core 6-Hành-Tinh engine (`unlock.ts`/`xp.ts`): DLC modules
// have no gate/checkpoint, no module-completion bonus (+100), no
// level-completion bonus (+1000) and no badges. The only status a DLC module
// is ever exposed as (API/UI) is AVAILABLE (not yet completed) or COMPLETED —
// NEVER LOCKED/COMING_SOON/IN_PROGRESS.
//
// A `ModuleProgress` row for a DLC module may still transiently sit at the
// Prisma enum value "IN_PROGRESS" while some but not all of a module's
// activities have a passing run (no new Prisma enum value needed — same
// `ProgressStatus` column the core engine uses) — this function is the single
// place that collapses that internal DB detail down to the 2-value shape the
// DLC API/UI actually expose, so both `GET /api/dlc/state` and
// `POST /api/dlc/activity-run` stay consistent without duplicating the rule.
// ---------------------------------------------------------------------------

export type DlcModuleStatus = "AVAILABLE" | "COMPLETED";

export function toDlcModuleStatus(progressStatus: string | undefined): DlcModuleStatus {
  return progressStatus === "COMPLETED" ? "COMPLETED" : "AVAILABLE";
}
