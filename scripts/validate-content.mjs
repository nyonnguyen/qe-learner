#!/usr/bin/env node
// scripts/validate-content.mjs
//
// Validate mọi file content JSON trong `src/content/` theo Zod schema
// (`src/schemas/content.ts`) — dùng trong CI (docs/DESIGN.md §10, §11).
//
// Convention đặt tên file (content chưa có ở Phase 0 — script này là stub sẵn
// sàng chạy khi `qe-content` bắt đầu soạn nội dung):
//   planet.json  -> PlanetSchema
//   level.json   -> LevelSchema
//   <module-id>.json (còn lại) -> ModuleSchema
//
// Exit code: 0 nếu mọi file hợp lệ (hoặc chưa có file nào), 1 nếu có lỗi.

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BadgeDefinitionSchema,
  CheckpointQuizSchema,
  LevelMetaSchema,
  ModuleSchema,
  PlanetMetaSchema,
} from "../src/schemas/content.ts";
// NOTE: can't import loader.ts here — it uses the `@/*` tsconfig path alias,
// which plain `node script.mjs` (no bundler) can't resolve. locale-overlay.ts
// has no aliased imports, so it's safe to import directly; the merge check
// below re-implements the (trivial) sidecar-file-lookup loader.ts already
// does, just scoped to single-file merges instead of the full stitched graph.
import { applyLocaleOverlay } from "../src/lib/content/locale-overlay.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_ROOT = path.join(__dirname, "..", "src", "content");

async function findJsonFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch((err) => {
    if (err.code === "ENOENT") return [];
    throw err;
  });

  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await findJsonFiles(full)));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      files.push(full);
    }
  }
  return files;
}

function schemaFor(filePath) {
  const base = path.basename(filePath);
  const parentDir = path.basename(path.dirname(filePath));
  // "planet.json"/"level.json" carry only their own metadata on disk —
  // `levels[]`/`modules[]` live in sibling files/dirs, stitched together at
  // runtime by src/lib/content/loader.ts (docs/DESIGN.md §17). Validate
  // against the *Meta schemas (no nested arrays required), not the full
  // PlanetSchema/LevelSchema.
  if (base === "planet.json") return { name: "PlanetMeta", schema: PlanetMetaSchema };
  if (base === "level.json") return { name: "LevelMeta", schema: LevelMetaSchema };
  if (base === "badges.json") return { name: "BadgeDefinition[]", schema: BadgeDefinitionSchema.array() };
  // Checkpoint quizzes live flat in src/content/checkpoints/<id>.json (docs/
  // DESIGN.md §19) — NOT nested under planets/, and NOT a Module (no
  // order/track/activities). Must be checked before the Module fallback,
  // otherwise every file here gets wrongly validated as a Module and fails.
  if (parentDir === "checkpoints") return { name: "CheckpointQuiz", schema: CheckpointQuizSchema };
  return { name: "Module", schema: ModuleSchema };
}

async function main() {
  const allFiles = await findJsonFiles(CONTENT_ROOT);
  // `*.en.json` overlay files (docs/DESIGN.md §51.2) are PARTIAL by design —
  // they only carry translatable fields, so validating them directly against
  // the full schema would always fail (missing id/order/xp/...). They're
  // validated indirectly below, by loading the merged (locale="en") result
  // through the real loader, which is the actual code path that consumes them.
  const files = allFiles.filter((f) => !f.endsWith(".en.json"));

  if (files.length === 0) {
    console.log(
      `[validate-content] Không tìm thấy file content nào trong ${path.relative(process.cwd(), CONTENT_ROOT)} — bỏ qua (chưa có nội dung, Phase 0).`
    );
    process.exit(0);
  }

  let hasError = false;

  for (const file of files) {
    const relative = path.relative(process.cwd(), file);
    const { name, schema } = schemaFor(file);

    let raw;
    try {
      raw = JSON.parse(await readFile(file, "utf-8"));
    } catch (err) {
      hasError = true;
      console.error(`[FAIL] ${relative}: invalid JSON — ${err.message}`);
      continue;
    }

    const result = schema.safeParse(raw);
    if (!result.success) {
      hasError = true;
      console.error(`[FAIL] ${relative} (${name}):`);
      for (const issue of result.error.issues) {
        console.error(`  - ${issue.path.join(".") || "<root>"}: ${issue.message}`);
      }
    } else {
      console.log(`[ok]   ${relative} (${name})`);
    }
  }

  // Second pass: for every base file that has a `.en.json` sidecar (docs/
  // DESIGN.md §51.2), merge it in and validate the MERGED result against the
  // same schema the base file uses. This is the only validation `.en.json`
  // files get (skipped by the first pass above since they're intentionally
  // partial) — it exercises the exact merge algorithm `loader.ts` uses at
  // runtime, just per-file instead of via the full stitched Planet[] graph.
  console.log('\n[validate-content] Checking locale="en" overlay merges…');
  let overlayCount = 0;
  for (const file of files) {
    const overlayPath = file.replace(/\.json$/, ".en.json");
    const relative = path.relative(process.cwd(), overlayPath);

    let overlayRaw;
    try {
      overlayRaw = JSON.parse(await readFile(overlayPath, "utf-8"));
    } catch (err) {
      if (err.code === "ENOENT") continue; // no overlay for this file yet — fine
      hasError = true;
      console.error(`[FAIL] ${relative}: invalid JSON — ${err.message}`);
      continue;
    }

    overlayCount++;
    const baseRaw = JSON.parse(await readFile(file, "utf-8")); // already parsed OK above
    const { name, schema } = schemaFor(file);
    const merged = applyLocaleOverlay(baseRaw, overlayRaw);
    const result = schema.safeParse(merged);
    if (!result.success) {
      hasError = true;
      console.error(`[FAIL] ${relative} (merged ${name}):`);
      for (const issue of result.error.issues) {
        console.error(`  - ${issue.path.join(".") || "<root>"}: ${issue.message}`);
      }
    } else {
      console.log(`[ok]   ${relative} (merged ${name})`);
    }
  }

  if (hasError) {
    console.error("\nvalidate-content: FAILED");
    process.exit(1);
  }

  console.log(`\nvalidate-content: OK (${files.length} file(s), ${overlayCount} locale=en overlay(s) checked)`);
}

main().catch((err) => {
  console.error("[validate-content] unexpected error:", err);
  process.exit(1);
});
