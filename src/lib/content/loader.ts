import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import {
  BadgeDefinitionSchema,
  CheckpointQuizSchema,
  LevelMetaSchema,
  ModuleSchema,
  PlanetMetaSchema,
  type BadgeDefinition,
  type CheckpointQuiz,
  type ContentModule,
  type Level,
  type Planet,
} from "@/schemas/content";

// ---------------------------------------------------------------------------
// Real content loader (docs/DESIGN.md §17) — reads the per-file convention on
// disk (`scripts/new-module.mjs` generates it) and stitches it into the
// nested `Planet[]` shape the rest of the app expects:
//
//   src/content/planets/<planet-slug>/planet.json
//   src/content/planets/<planet-slug>/level-<level-id>/level.json
//   src/content/planets/<planet-slug>/level-<level-id>/module-<module-id>.json
//
// Server-only (`node:fs`) — never import this from a "use client" file.
//
// Fails LOUD (throws) on a file that exists but doesn't match its schema —
// this is authored content, not user input, so a bad file is a bug to catch
// immediately, not something to silently paper over. Returns `[]` (not an
// error) when the root directory doesn't exist yet or has no planet
// subdirectories — that's the normal "nothing authored yet" state during
// Phase 2/3, and `getContentGraph()` falls back to the dev fixture for it.
// ---------------------------------------------------------------------------

function readJson(filePath: string): unknown {
  return JSON.parse(readFileSync(filePath, "utf-8"));
}

function parseOrThrow<T>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: unknown } }, value: unknown, filePath: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(`Content loader: ${filePath} failed schema validation: ${JSON.stringify(result.error)}`);
  }
  return result.data as T;
}

function listDirs(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
}

function loadModule(levelDir: string, fileName: string): ContentModule {
  const filePath = path.join(levelDir, fileName);
  return parseOrThrow(ModuleSchema, readJson(filePath), filePath);
}

function loadLevel(levelDir: string): Level {
  const levelJsonPath = path.join(levelDir, "level.json");
  const meta = parseOrThrow(LevelMetaSchema, readJson(levelJsonPath), levelJsonPath);

  const moduleFiles = readdirSync(levelDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.startsWith("module-") && e.name.endsWith(".json"))
    .map((e) => e.name);

  const modules = moduleFiles.map((f) => loadModule(levelDir, f)).sort((a, b) => a.order - b.order);

  return { ...meta, modules };
}

function loadPlanet(planetDir: string): Planet {
  const planetJsonPath = path.join(planetDir, "planet.json");
  const meta = parseOrThrow(PlanetMetaSchema, readJson(planetJsonPath), planetJsonPath);

  const levelDirNames = listDirs(planetDir).filter((name) => name.startsWith("level-"));
  const levels = levelDirNames.map((name) => loadLevel(path.join(planetDir, name))).sort((a, b) => a.order - b.order);

  return { ...meta, levels };
}

/** Reads `<rootDir>/<planet-slug>/planet.json` + nested levels/modules for
 * every planet subdirectory found. Returns `[]` if `rootDir` doesn't exist or
 * has no subdirectories (nothing authored yet) — throws on malformed content. */
export function loadContentGraphFromDir(rootDir: string): Planet[] {
  let planetDirNames: string[];
  try {
    planetDirNames = listDirs(rootDir);
  } catch (err) {
    if (isNoEntError(err)) return [];
    throw err;
  }

  const planets = planetDirNames.map((name) => loadPlanet(path.join(rootDir, name)));
  return planets.sort((a, b) => a.order - b.order);
}

/** Reads a flat `BadgeDefinition[]` from `<filePath>` (a single JSON array).
 * Returns `[]` if the file doesn't exist — badge metadata is optional content
 * (docs/DESIGN.md §15.2: a badge id without a matching definition falls back
 * to a generic display, it's not an error). */
export function loadBadgeDefinitionsFromFile(filePath: string): BadgeDefinition[] {
  let raw: unknown;
  try {
    raw = readJson(filePath);
  } catch (err) {
    if (isNoEntError(err)) return [];
    throw err;
  }
  return parseOrThrow(BadgeDefinitionSchema.array(), raw, filePath);
}

/** Reads a single `CheckpointQuiz` from `<filePath>` (docs/DESIGN.md §19).
 * Returns `null` if the file doesn't exist (checkpoint not authored yet /
 * unknown checkpointId — caller should 404, not crash). */
export function loadCheckpointQuizFromFile(filePath: string): CheckpointQuiz | null {
  let raw: unknown;
  try {
    raw = readJson(filePath);
  } catch (err) {
    if (isNoEntError(err)) return null;
    throw err;
  }
  return parseOrThrow(CheckpointQuizSchema, raw, filePath);
}

function isNoEntError(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "ENOENT";
}
