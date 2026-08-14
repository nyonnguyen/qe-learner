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

// Board-palette status tones (docs/DESIGN.md §60), one meaning per colour:
// signal = powered/ready, power(amber) = energised/in flight, ok = healthy,
// dim ink = unpowered. Every use site pairs the colour with the label above, so
// colour is never the only carrier of the state.
export const STATUS_BADGE_CLASS: Record<ModuleNavStatus, string> = {
  LOCKED: "bg-board-raised text-ink-faint ring-1 ring-hairline",
  AVAILABLE: "bg-signal/15 text-signal ring-1 ring-signal/30",
  IN_PROGRESS: "bg-power/15 text-power ring-1 ring-power/30",
  COMPLETED: "bg-ok/15 text-ok ring-1 ring-ok/30",
  COMING_SOON: "bg-board-raised text-ink-faint ring-1 ring-hairline",
};

/** The `Led` tone that goes with each status — keeps the map, the module list and
 * the planet header in agreement about which light is on. */
export const STATUS_LED_TONE: Record<ModuleNavStatus, "off" | "ok" | "live" | "power"> = {
  LOCKED: "off",
  AVAILABLE: "live",
  IN_PROGRESS: "power",
  COMPLETED: "ok",
  COMING_SOON: "off",
};
