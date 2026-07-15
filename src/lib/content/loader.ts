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
import { applyLocaleOverlay } from "./locale-overlay";

// `"vi" | "en"` duplicated here (rather than `import type { Locale } from
// "@/lib/i18n/context"`) on purpose (docs/DESIGN.md §51.4): `context.tsx` is a
// `"use client"` module, and this file is server-only (`node:fs`) — even a
// type-only import would tie this module's typecheck to a client component
// file for no real benefit (the two are the same literal union, so nothing
// is lost keeping them structurally-typed-but-separately-declared).
export type Locale = "vi" | "en";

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

/** Sidecar overlay path for a given locale (docs/DESIGN.md §51.2), e.g.
 * `module-1.1.1.json` -> `module-1.1.1.en.json`. Returns `filePath` unchanged
 * for `"vi"` (no sidecar — the base file itself IS the vi content). */
function localeFilePath(filePath: string, locale: Locale): string {
  if (locale === "vi") return filePath;
  return filePath.replace(/\.json$/, `.${locale}.json`);
}

/** Reads the `.en.json` sidecar overlay for `baseFilePath`, if any. Returns
 * `undefined` (not an error) when the overlay doesn't exist — most files have
 * no translation yet, dịch dần từng file (§51.2), and `applyLocaleOverlay`
 * already treats `undefined` as "no overlay, use base as-is". Any OTHER read
 * error (e.g. malformed JSON in the overlay file) still throws — an overlay
 * that exists but is broken is a bug to catch immediately, same policy as the
 * base content files. */
function readOverlayJson(baseFilePath: string, locale: Locale): unknown {
  if (locale === "vi") return undefined;
  try {
    return readJson(localeFilePath(baseFilePath, locale));
  } catch (err) {
    if (isNoEntError(err)) return undefined;
    throw err;
  }
}

/** Reads `filePath`, merges in its `.en.json` sidecar overlay (when
 * `locale === "en"`), and returns the RAW (not yet schema-validated) merged
 * value — schema validation happens once, after merge, at each call site
 * below (docs/DESIGN.md §51.2: "validate kết quả đã merge bằng chính schema
 * hiện có", no separate overlay schema). */
function readLocalizedJson(filePath: string, locale: Locale): unknown {
  const base = readJson(filePath);
  const overlay = readOverlayJson(filePath, locale);
  return applyLocaleOverlay(base, overlay);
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

function loadModule(levelDir: string, fileName: string, locale: Locale): ContentModule {
  const filePath = path.join(levelDir, fileName);
  return parseOrThrow(ModuleSchema, readLocalizedJson(filePath, locale), filePath);
}

function loadLevel(levelDir: string, locale: Locale): Level {
  const levelJsonPath = path.join(levelDir, "level.json");
  const meta = parseOrThrow(LevelMetaSchema, readLocalizedJson(levelJsonPath, locale), levelJsonPath);

  // Excludes `.en.json` sidecar overlays (docs/DESIGN.md §51.2) — those also
  // match `startsWith("module-") && endsWith(".json")` (e.g.
  // `module-1.1.2.en.json`), but must NOT be discovered as their own base
  // module: `readLocalizedJson()` above already reads them as an overlay of
  // their corresponding base file, keyed by filename, not as a standalone
  // `module-*.json`.
  const moduleFiles = readdirSync(levelDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.startsWith("module-") && e.name.endsWith(".json") && !e.name.endsWith(".en.json"))
    .map((e) => e.name);

  const modules = moduleFiles.map((f) => loadModule(levelDir, f, locale)).sort((a, b) => a.order - b.order);

  return { ...meta, modules };
}

function loadPlanet(planetDir: string, locale: Locale): Planet {
  const planetJsonPath = path.join(planetDir, "planet.json");
  const meta = parseOrThrow(PlanetMetaSchema, readLocalizedJson(planetJsonPath, locale), planetJsonPath);

  const levelDirNames = listDirs(planetDir).filter((name) => name.startsWith("level-"));
  const levels = levelDirNames
    .map((name) => loadLevel(path.join(planetDir, name), locale))
    .sort((a, b) => a.order - b.order);

  return { ...meta, levels };
}

/** Reads `<rootDir>/<planet-slug>/planet.json` + nested levels/modules for
 * every planet subdirectory found. Returns `[]` if `rootDir` doesn't exist or
 * has no subdirectories (nothing authored yet) — throws on malformed content.
 * `locale` defaults to `"vi"` (docs/DESIGN.md §51.4) — passing `"en"` merges
 * in each file's `.en.json` sidecar overlay (if any) before validating. */
export function loadContentGraphFromDir(rootDir: string, locale: Locale = "vi"): Planet[] {
  let planetDirNames: string[];
  try {
    planetDirNames = listDirs(rootDir);
  } catch (err) {
    if (isNoEntError(err)) return [];
    throw err;
  }

  const planets = planetDirNames.map((name) => loadPlanet(path.join(rootDir, name), locale));
  return planets.sort((a, b) => a.order - b.order);
}

/** Reads a flat `BadgeDefinition[]` from `<filePath>` (a single JSON array).
 * Returns `[]` if the file doesn't exist — badge metadata is optional content
 * (docs/DESIGN.md §15.2: a badge id without a matching definition falls back
 * to a generic display, it's not an error). `locale` defaults to `"vi"`
 * (§51.4) — `"en"` merges in `<filePath>`'s `.en.json` sidecar overlay. */
export function loadBadgeDefinitionsFromFile(filePath: string, locale: Locale = "vi"): BadgeDefinition[] {
  let raw: unknown;
  try {
    raw = readJson(filePath);
  } catch (err) {
    if (isNoEntError(err)) return [];
    throw err;
  }
  const merged = applyLocaleOverlay(raw, readOverlayJson(filePath, locale));
  return parseOrThrow(BadgeDefinitionSchema.array(), merged, filePath);
}

/** Reads a single `CheckpointQuiz` from `<filePath>` (docs/DESIGN.md §19).
 * Returns `null` if the file doesn't exist (checkpoint not authored yet /
 * unknown checkpointId — caller should 404, not crash). `locale` defaults to
 * `"vi"` (§51.4) — `"en"` merges in `<filePath>`'s `.en.json` sidecar overlay. */
export function loadCheckpointQuizFromFile(filePath: string, locale: Locale = "vi"): CheckpointQuiz | null {
  let raw: unknown;
  try {
    raw = readJson(filePath);
  } catch (err) {
    if (isNoEntError(err)) return null;
    throw err;
  }
  const merged = applyLocaleOverlay(raw, readOverlayJson(filePath, locale));
  return parseOrThrow(CheckpointQuizSchema, merged, filePath);
}

function isNoEntError(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "ENOENT";
}
