import type { ModuleNavStatus } from "@/lib/game";

// Shared Vietnamese status copy + badge styling for anything that renders a
// `ModuleNavStatus` (planet nodes on the map, module list items). Centralized
// so the map and the planet/level/module list always agree on wording.
export const STATUS_LABEL_VI: Record<ModuleNavStatus, string> = {
  LOCKED: "Đã khoá",
  AVAILABLE: "Có thể học",
  IN_PROGRESS: "Đang học",
  COMPLETED: "Hoàn thành",
  COMING_SOON: "Sắp ra mắt",
};

export const STATUS_BADGE_CLASS: Record<ModuleNavStatus, string> = {
  LOCKED: "bg-muted text-muted-foreground",
  AVAILABLE: "bg-primary/15 text-primary",
  IN_PROGRESS: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  COMPLETED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  COMING_SOON: "bg-muted text-muted-foreground",
};
