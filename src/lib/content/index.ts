import path from "node:path";

import type { BadgeDefinition, CheckpointQuiz, ContentModule, Level, Planet } from "@/schemas/content";
import {
  devFixtureBadgeDefinitions,
  devFixtureCheckpointQuizzes,
  devFixtureContentGraph,
} from "@/content/__fixtures__/dev-content-graph";
import { loadBadgeDefinitionsFromFile, loadCheckpointQuizFromFile, loadContentGraphFromDir } from "./loader";

const CONTENT_ROOT = path.join(process.cwd(), "src", "content", "planets");
const BADGES_FILE = path.join(process.cwd(), "src", "content", "badges.json");
const CHECKPOINTS_DIR = path.join(process.cwd(), "src", "content", "checkpoints");

// ---------------------------------------------------------------------------
// Content graph accessor used by the progress API (`src/app/api/progress`).
//
// Real content loader wired in 2026-07-10 (docs/DESIGN.md §17). Test seam:
// `CONTENT_SOURCE=fixture` forces the dev/test fixture regardless of what's
// on disk — set globally for `vitest` (`vitest.setup.ts`) and for the e2e
// standalone server (`scripts/e2e-serve.sh`), so the existing test suite
// (hardcoded to fixture ids like `fxa-1-1`/`fxb-1-1`) stays decoupled from
// real content as it's authored. Outside that seam: real content (once
// authored) takes priority; falls back to the fixture only while
// `src/content/planets/` has no planet subdirectories yet (nothing authored).
// A malformed real content file still throws (see `loader.ts`) — that's a
// bug to catch immediately, not something to paper over with the fixture.
// ---------------------------------------------------------------------------

export function getContentGraph(): Planet[] {
  if (process.env.CONTENT_SOURCE === "fixture") return devFixtureContentGraph;
  const real = loadContentGraphFromDir(CONTENT_ROOT);
  return real.length > 0 ? real : devFixtureContentGraph;
}

/**
 * Flat badge metadata catalog (§15.2 DESIGN.md) — separate from
 * `getContentGraph()` on purpose: `Planet[]` shape/callers (map, planet,
 * progress API) are already relied upon in several places and unrelated to
 * badge display metadata. Same test seam / real-content-first policy as
 * `getContentGraph()` (docs/DESIGN.md §17).
 */
export function getBadgeDefinitions(): BadgeDefinition[] {
  if (process.env.CONTENT_SOURCE === "fixture") return devFixtureBadgeDefinitions;
  const real = loadBadgeDefinitionsFromFile(BADGES_FILE);
  return real.length > 0 ? real : devFixtureBadgeDefinitions;
}

/**
 * A single checkpoint quiz by id (docs/DESIGN.md §19) — `null` if unknown
 * (caller should 404, not crash). Same test seam / real-content-first policy
 * as `getContentGraph()`; falls back to the fixture quiz ONLY for the id it
 * defines (`cp-fixture-foundation`), not as a generic catch-all.
 */
export function getCheckpointQuiz(checkpointId: string): CheckpointQuiz | null {
  if (process.env.CONTENT_SOURCE === "fixture") return devFixtureCheckpointQuizzes[checkpointId] ?? null;
  const real = loadCheckpointQuizFromFile(path.join(CHECKPOINTS_DIR, `${checkpointId}.json`));
  return real ?? devFixtureCheckpointQuizzes[checkpointId] ?? null;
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
