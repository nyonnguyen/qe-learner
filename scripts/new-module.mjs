#!/usr/bin/env node
// scripts/new-module.mjs
//
// Sinh khung file nội dung module theo ModuleSchema (`src/schemas/content.ts`).
// Việc lặp cơ học — script hoá theo docs/WORKFLOW.md §3.
//
// Usage:
//   node scripts/new-module.mjs <planet-slug> <level-id> <module-id> "<Title>"
//
// Ví dụ:
//   node scripts/new-module.mjs planet-1 1.1 1.1.1 "Vai trò của QE trong SDLC"
//
// Output: src/content/planets/<planet-slug>/level-<level-id>/module-<module-id>.json

import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ModuleSchema } from "../src/schemas/content.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_ROOT = path.join(__dirname, "..", "src", "content", "planets");

function usageAndExit(message) {
  if (message) console.error(`Error: ${message}\n`);
  console.error(
    'Usage: node scripts/new-module.mjs <planet-slug> <level-id> <module-id> "<Title>"'
  );
  console.error(
    '  ex:  node scripts/new-module.mjs planet-1 1.1 1.1.1 "Vai trò của QE trong SDLC"'
  );
  process.exit(1);
}

const [planetSlug, levelId, moduleId, title] = process.argv.slice(2);

if (!planetSlug || !levelId || !moduleId || !title) {
  usageAndExit("thiếu tham số bắt buộc");
}

const orderSegment = moduleId.split(".").pop();
const order = Number.parseInt(orderSegment, 10) || 1;

const moduleSkeleton = {
  id: moduleId,
  order,
  title,
  track: "both",
  objective: ["Sau bài này tôi có thể ..."],
  theory: {
    source: "inline",
    value: `## ${title}\n\nTODO: lý thuyết ngắn (qe-content soạn theo chuẩn ISTQB).`,
  },
  xp: 100,
  activities: [
    {
      id: `${moduleId}-a1`,
      type: "reading",
      title: "Đọc mở đầu",
      xp: 20,
      prompt: "Đọc và tiếp tục",
      grading: { mode: "rule", passingScore: 0 },
      body: {
        source: "inline",
        value: "TODO: micro-lesson mở đầu module.",
      },
    },
  ],
};

const result = ModuleSchema.safeParse(moduleSkeleton);
if (!result.success) {
  console.error("Template tự sinh không hợp lệ theo ModuleSchema (bug trong script):");
  for (const issue of result.error.issues) {
    console.error(`  - ${issue.path.join(".") || "<root>"}: ${issue.message}`);
  }
  process.exit(1);
}

const outDir = path.join(CONTENT_ROOT, planetSlug, `level-${levelId}`);
const outFile = path.join(outDir, `module-${moduleId}.json`);

const alreadyExists = await access(outFile)
  .then(() => true)
  .catch(() => false);

if (alreadyExists) {
  usageAndExit(`file đã tồn tại: ${path.relative(process.cwd(), outFile)}`);
}

await mkdir(outDir, { recursive: true });
await writeFile(outFile, `${JSON.stringify(result.data, null, 2)}\n`, "utf-8");

console.log(`Created ${path.relative(process.cwd(), outFile)}`);
