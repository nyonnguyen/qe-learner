import type { Planet } from "@/schemas/content";
import type { ModuleNavStatus } from "./unlock";

// ---------------------------------------------------------------------------
// Planet-map aggregation — pure UI-data helper (NOT part of the DESIGN.md §6
// unlock/xp/badge engine contract, but deliberately kept pure + colocated in
// `src/lib/game` so it stays trivially unit-testable the same way).
//
// Phase 1 UX decision (docs/DESIGN.md §6.5): the map ALWAYS renders 6 planet
// nodes, even though `getContentGraph()` only returns however many planets
// currently exist in content (today: the 3-planet dev fixture — see
// `src/content/__fixtures__/dev-content-graph.ts`; real content adds more in
// Phase 2+). This function pads missing `order` slots (1..6) with a synthetic
// COMING_SOON placeholder node (`slug: null`, not clickable) so the map
// component never has to know whether it's looking at real or placeholder
// content — see report assumption: real content is expected to assign each
// planet a distinct `order` in 1..6; if content ever ships a 7th planet this
// function will still render it (via the "extra" branch below) rather than
// silently drop it, but the fixed 6-slot SVG layout in `PlanetMap` assumes
// at most 6 nodes for its hardcoded positions.
// ---------------------------------------------------------------------------

export const TOTAL_PLANET_SLOTS = 6;

export type PlanetMapNodeStatus = ModuleNavStatus;

export interface PlanetMapNode {
  /** Real planet id, or a synthetic `placeholder-<order>` id for empty slots. */
  id: string;
  /** `null` for slots with no real content yet — never navigable. */
  slug: string | null;
  order: number;
  title: string;
  subtitle?: string;
  /** Content `theme` field (§5.2) when real; `"coming-soon"` for placeholders. */
  theme: string;
  status: PlanetMapNodeStatus;
  /** Derived nav affordance — COMING_SOON and (defensively) fully-LOCKED
   * planets are shown but not clickable, per the confirmed Phase 1 UX rule. */
  clickable: boolean;
  /** Average of `moduleScore[moduleId]` (§52.4) across this planet's modules
   * THAT HAVE a score — `undefined` (not 0) when none of the planet's
   * modules have been attempted yet, so the UI can skip the badge instead of
   * inventing a score. */
  score?: number;
}

/** Plain average of `moduleScore[moduleId]` across the planet's modules that
 * have a score — skips modules with no entry (unattempted) rather than
 * treating them as 0. `undefined` if none of the planet's modules have any
 * score data yet. */
function averagePlanetScore(planet: Planet, moduleScore: Record<string, number>): number | undefined {
  const allModuleIds = planet.levels.flatMap((level) => level.modules.map((m) => m.id));
  const scores = allModuleIds.map((id) => moduleScore[id]).filter((s): s is number => s !== undefined);
  if (scores.length === 0) return undefined;
  return scores.reduce((sum, s) => sum + s, 0) / scores.length;
}

function aggregatePlanetStatus(planet: Planet, statusByModuleId: Map<string, ModuleNavStatus>): PlanetMapNodeStatus {
  const allModuleIds = planet.levels.flatMap((level) => level.modules.map((m) => m.id));
  if (allModuleIds.length === 0) return "COMING_SOON";

  const statuses = allModuleIds.map((id) => statusByModuleId.get(id));
  if (statuses.every((s) => s === "COMING_SOON")) return "COMING_SOON";
  if (statuses.every((s) => s === "COMPLETED")) return "COMPLETED";
  if (statuses.some((s) => s === "COMPLETED" || s === "IN_PROGRESS")) return "IN_PROGRESS";
  if (statuses.some((s) => s === "AVAILABLE")) return "AVAILABLE";
  return "LOCKED";
}

/**
 * Build the 6 (or more, see module doc comment) planet-map nodes from the
 * real content graph + the real per-module nav status computed by
 * `computeUnlockState` (typically via `GET /api/progress/state`).
 */
export function computePlanetMapNodes(
  planets: Planet[],
  moduleStatus: Map<string, ModuleNavStatus> | Record<string, ModuleNavStatus>,
  moduleScore: Record<string, number> = {}
): PlanetMapNode[] {
  const statusByModuleId = moduleStatus instanceof Map ? moduleStatus : new Map(Object.entries(moduleStatus));

  const byOrder = new Map<number, Planet>();
  for (const planet of planets) {
    byOrder.set(planet.order, planet);
  }

  const maxOrder = Math.max(TOTAL_PLANET_SLOTS, ...planets.map((p) => p.order));
  const nodes: PlanetMapNode[] = [];

  for (let order = 1; order <= maxOrder; order++) {
    const planet = byOrder.get(order);
    if (!planet) {
      nodes.push({
        id: `placeholder-${order}`,
        slug: null,
        order,
        title: `Hành tinh ${order}`,
        subtitle: "Sắp ra mắt",
        theme: "coming-soon",
        status: "COMING_SOON",
        clickable: false,
      });
      continue;
    }

    const status = aggregatePlanetStatus(planet, statusByModuleId);
    nodes.push({
      id: planet.id,
      slug: planet.slug,
      order,
      title: planet.title,
      subtitle: planet.subtitle,
      theme: planet.theme,
      status,
      clickable: status !== "COMING_SOON" && status !== "LOCKED",
      score: averagePlanetScore(planet, moduleScore),
    });
  }

  return nodes;
}
