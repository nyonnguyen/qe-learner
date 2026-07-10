import type { BadgeDefinition, ContentModule, Level, Planet } from "@/schemas/content";
import { devFixtureBadgeDefinitions, devFixtureContentGraph } from "@/content/__fixtures__/dev-content-graph";

// ---------------------------------------------------------------------------
// Content graph accessor used by the progress API (`src/app/api/progress`).
//
// ASSUMPTION (flagged for PM/QA — not explicit in the Phase 1 task scope):
// `src/content/planets/` has no real curriculum content yet (Phase 2/3 work,
// see docs/PLAN.md). There is no file-based loader/validator wired up yet
// either (that's part of authoring real content). Until then, this function
// returns the dev/test fixture graph (`src/content/__fixtures__/dev-content-graph.ts`)
// so the Phase 1 game engine + progress API are functional and testable
// end-to-end. Swap the body of `getContentGraph` for a real loader (read +
// `PlanetSchema`-validate files under `src/content/planets`) in Phase 2 — call
// sites only depend on the `Planet[]` return type, not on where it comes from.
// ---------------------------------------------------------------------------

export function getContentGraph(): Planet[] {
  return devFixtureContentGraph;
}

/**
 * Flat badge metadata catalog (§15.2 DESIGN.md) — separate from
 * `getContentGraph()` on purpose: `Planet[]` shape/callers (map, planet,
 * progress API) are already relied upon in several places and unrelated to
 * badge display metadata. Returns the dev/test fixture for the same reason
 * `getContentGraph()` does (no real content authored yet); swap alongside it
 * when a real content loader lands in Phase 2.
 */
export function getBadgeDefinitions(): BadgeDefinition[] {
  return devFixtureBadgeDefinitions;
}

export interface ModuleLocation {
  planet: Planet;
  level: Level;
  module: ContentModule;
}

/** Find a module by id anywhere in the content graph, along with its parent
 * level/planet (needed by the progress API to evaluate level/planet rollups). */
export function findModuleById(planets: Planet[], moduleId: string): ModuleLocation | null {
  for (const planet of planets) {
    for (const level of planet.levels) {
      const foundModule = level.modules.find((m) => m.id === moduleId);
      if (foundModule) {
        return { planet, level, module: foundModule };
      }
    }
  }
  return null;
}
