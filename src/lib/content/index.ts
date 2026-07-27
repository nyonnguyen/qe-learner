import path from "node:path";

import type {
  BadgeDefinition,
  CheckpointQuiz,
  ClientSafeContentModule,
  ContentModule,
  Level,
  Planet,
} from "@/schemas/content";
import {
  devFixtureBadgeDefinitions,
  devFixtureCheckpointQuizzes,
  devFixtureContentGraph,
} from "@/content/__fixtures__/dev-content-graph";
import { loadBadgeDefinitionsFromFile, loadCheckpointQuizFromFile, loadContentGraphFromDir, type Locale } from "./loader";

export type { Locale } from "./loader";

const CONTENT_ROOT = path.join(process.cwd(), "src", "content", "planets");
const BADGES_FILE = path.join(process.cwd(), "src", "content", "badges.json");
const CHECKPOINTS_DIR = path.join(process.cwd(), "src", "content", "checkpoints");
const DLC_CONTENT_ROOT = path.join(process.cwd(), "src", "content", "dlc");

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

// ---------------------------------------------------------------------------
// In-memory cache (docs/DESIGN.md §55.2) — every `page.tsx` under `(game)`
// calls `getRequestLocale()` -> `cookies()`, which opts the whole route out of
// Next.js's Full Route Cache (always dynamic), so without this the
// `readFileSync`/`readdirSync` walk in `loader.ts` re-ran on EVERY request.
// Content only changes at redeploy time (no runtime content-editing
// mechanism), so caching forever (no TTL/invalidation) per process is safe.
// Keyed by the same arguments each function is called with (locale, plus
// checkpointId for the per-checkpoint quiz) so different locales/checkpoints
// don't collide.
//
// Deliberately does NOT wrap the `CONTENT_SOURCE === "fixture"` branch below
// — that branch already returns the fixture's own module-level constant
// object directly (no per-call work to cache), and the existing test suite
// is written against that exact behavior; routing it through this cache too
// would change nothing observable but adds risk for no benefit.
//
// Safe to return the cached array/object as-is (no defensive copy) rather
// than a fresh clone per call: audited every caller of `getContentGraph`/
// `getBadgeDefinitions`/`getCheckpointQuiz` (progress API routes, `map`/
// `planet`/`module`/`checkpoint` page.tsx, `findModuleById`) and none mutates
// the `Planet[]`/`BadgeDefinition[]`/`CheckpointQuiz` it receives — read-only
// traversal/lookup only (any list re-ordering done by a caller, e.g.
// `planet-page-client.tsx`, already copies with `[...array].sort(...)` first).
// ---------------------------------------------------------------------------

const contentGraphCache = new Map<Locale, Planet[]>();
const badgeDefinitionsCache = new Map<Locale, BadgeDefinition[]>();
const checkpointQuizCache = new Map<string, CheckpointQuiz | null>();

export function getContentGraph(locale: Locale = "vi"): Planet[] {
  if (process.env.CONTENT_SOURCE === "fixture") return devFixtureContentGraph;
  const cached = contentGraphCache.get(locale);
  if (cached) return cached;
  const real = loadContentGraphFromDir(CONTENT_ROOT, locale);
  const result = real.length > 0 ? real : devFixtureContentGraph;
  contentGraphCache.set(locale, result);
  return result;
}

/**
 * DLC content graph (docs/DESIGN.md §46.2) — reads from a directory tree
 * COMPLETELY SEPARATE from `CONTENT_ROOT`/`getContentGraph()` above, on
 * purpose: `computeUnlockState`/`evaluateBadges`/`computePlanetMapNodes` (the
 * map/unlock/badge engines used by the 6 Hành Tinh chính) must never see a
 * DLC module. No fixture fallback and no `CONTENT_SOURCE=fixture` seam like
 * `getContentGraph()` — DLC has no dev fixture, so this simply returns `[]`
 * (via `loadContentGraphFromDir`, which already treats a missing/empty root
 * directory as "nothing authored yet", not an error) until real DLC content
 * is authored under `src/content/dlc/<dlc-id>/`.
 */
export function getDlcGraph(locale: Locale = "vi"): Planet[] {
  return loadContentGraphFromDir(DLC_CONTENT_ROOT, locale);
}

/**
 * Flat badge metadata catalog (§15.2 DESIGN.md) — separate from
 * `getContentGraph()` on purpose: `Planet[]` shape/callers (map, planet,
 * progress API) are already relied upon in several places and unrelated to
 * badge display metadata. Same test seam / real-content-first policy as
 * `getContentGraph()` (docs/DESIGN.md §17).
 */
export function getBadgeDefinitions(locale: Locale = "vi"): BadgeDefinition[] {
  if (process.env.CONTENT_SOURCE === "fixture") return devFixtureBadgeDefinitions;
  const cached = badgeDefinitionsCache.get(locale);
  if (cached) return cached;
  const real = loadBadgeDefinitionsFromFile(BADGES_FILE, locale);
  const result = real.length > 0 ? real : devFixtureBadgeDefinitions;
  badgeDefinitionsCache.set(locale, result);
  return result;
}

/**
 * A single checkpoint quiz by id (docs/DESIGN.md §19) — `null` if unknown
 * (caller should 404, not crash). Same test seam / real-content-first policy
 * as `getContentGraph()`; falls back to the fixture quiz ONLY for the id it
 * defines (`cp-fixture-foundation`), not as a generic catch-all.
 */
export function getCheckpointQuiz(checkpointId: string, locale: Locale = "vi"): CheckpointQuiz | null {
  if (process.env.CONTENT_SOURCE === "fixture") return devFixtureCheckpointQuizzes[checkpointId] ?? null;
  const cacheKey = `${checkpointId}::${locale}`;
  if (checkpointQuizCache.has(cacheKey)) return checkpointQuizCache.get(cacheKey) ?? null;
  const real = loadCheckpointQuizFromFile(path.join(CHECKPOINTS_DIR, `${checkpointId}.json`), locale);
  const result = real ?? devFixtureCheckpointQuizzes[checkpointId] ?? null;
  checkpointQuizCache.set(cacheKey, result);
  return result;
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

/**
 * Server->client projection of a `ContentModule` (docs/DESIGN.md §27.4) —
 * strips `subjectCorrectImpl`/`subjectBuggyImpl` from any `code-sandbox`
 * activity before the module ever reaches a client component. This is the
 * ONLY place `ContentModule` (full, server-only shape) crosses into
 * `ClientSafeContentModule` (client-facing) — `src/app/(game)/module/[id]/
 * page.tsx` (the sole caller today) MUST call this before passing a module
 * to `ModulePlayerClient`, never the raw `ContentModule` from
 * `findModuleById`/`getContentGraph()` directly.
 *
 * Deliberately an ALLOW-list (only the fields known safe are copied into the
 * `code-sandbox` branch) rather than a deny-list/destructure-omit — given
 * what's at stake (the 2 omitted fields are literally the answer key), an
 * allow-list fails closed if a future field is added to
 * `CodeSandboxActivitySchema` and someone forgets to update this function:
 * the new field simply won't reach the client (safe default) instead of
 * silently leaking (which a deny-list would do).
 */
export function toClientSafeModule(module: ContentModule): ClientSafeContentModule {
  return {
    ...module,
    activities: module.activities.map((activity) => {
      if (activity.type !== "code-sandbox") return activity;
      const { id, type, title, xp, prompt, grading, language, starterCode, subjectDescription } = activity;
      return { id, type, title, xp, prompt, grading, language, starterCode, subjectDescription };
    }),
  };
}
