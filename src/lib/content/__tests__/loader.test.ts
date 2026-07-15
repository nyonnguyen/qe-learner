import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { loadBadgeDefinitionsFromFile, loadContentGraphFromDir } from "../loader";

let tmpDir: string | null = null;

function makeTmpDir(): string {
  tmpDir = mkdtempSync(path.join(tmpdir(), "qe-content-loader-test-"));
  return tmpDir;
}

afterEach(() => {
  if (tmpDir) {
    rmSync(tmpDir, { recursive: true, force: true });
    tmpDir = null;
  }
});

const validModule = {
  id: "1.1.1",
  order: 1,
  title: "[fixture] Module 1",
  track: "both",
  objective: ["objective 1"],
  theory: { source: "inline", value: "theory" },
  xp: 100,
  activities: [
    {
      id: "1.1.1-a1",
      type: "reading",
      title: "Reading",
      xp: 20,
      prompt: "prompt",
      grading: { mode: "rule", passingScore: 70 },
      body: { source: "inline", value: "body" },
    },
  ],
};

function writeValidPlanet(root: string) {
  const planetDir = path.join(root, "planet-1");
  const levelDir = path.join(planetDir, "level-1.1");
  mkdirSync(levelDir, { recursive: true });

  writeFileSync(
    path.join(planetDir, "planet.json"),
    JSON.stringify({
      id: "planet-1",
      slug: "planet-1",
      order: 1,
      title: "[fixture] Planet 1",
      subtitle: "subtitle",
      theme: "foundation",
    })
  );
  writeFileSync(
    path.join(levelDir, "level.json"),
    JSON.stringify({ id: "1.1", order: 1, title: "[fixture] Level 1.1", objective: "objective" })
  );
  writeFileSync(path.join(levelDir, "module-1.1.1.json"), JSON.stringify(validModule));
}

describe("loadContentGraphFromDir", () => {
  it("returns [] when the root directory doesn't exist (nothing authored yet)", () => {
    const result = loadContentGraphFromDir(path.join(tmpdir(), "qe-content-does-not-exist-xyz"));
    expect(result).toEqual([]);
  });

  it("stitches planet.json + level.json + module-*.json into a nested Planet[]", () => {
    const root = makeTmpDir();
    writeValidPlanet(root);

    const result = loadContentGraphFromDir(root);
    expect(result).toHaveLength(1);
    expect(result[0].slug).toBe("planet-1");
    expect(result[0].levels).toHaveLength(1);
    expect(result[0].levels[0].modules).toHaveLength(1);
    expect(result[0].levels[0].modules[0].id).toBe("1.1.1");
  });

  it("sorts modules within a level and levels within a planet by `order`", () => {
    const root = makeTmpDir();
    const planetDir = path.join(root, "planet-1");
    const levelDir = path.join(planetDir, "level-1.1");
    mkdirSync(levelDir, { recursive: true });
    writeFileSync(
      path.join(planetDir, "planet.json"),
      JSON.stringify({ id: "planet-1", slug: "planet-1", order: 1, title: "P", subtitle: "s", theme: "t" })
    );
    writeFileSync(path.join(levelDir, "level.json"), JSON.stringify({ id: "1.1", order: 1, title: "L", objective: "o" }));
    writeFileSync(path.join(levelDir, "module-second.json"), JSON.stringify({ ...validModule, id: "second", order: 2 }));
    writeFileSync(path.join(levelDir, "module-first.json"), JSON.stringify({ ...validModule, id: "first", order: 1 }));

    const result = loadContentGraphFromDir(root);
    expect(result[0].levels[0].modules.map((m) => m.id)).toEqual(["first", "second"]);
  });

  it("locale='en' merges each file's `.en.json` sidecar overlay (docs/DESIGN.md §51.2), falling back to vi content when a field/file has no overlay", () => {
    const root = makeTmpDir();
    writeValidPlanet(root);
    const levelDir = path.join(root, "planet-1", "level-1.1");
    // Overlay only translates `title` — everything else (xp, activities, ...)
    // must fall back to the vi base unchanged.
    writeFileSync(path.join(levelDir, "module-1.1.1.en.json"), JSON.stringify({ title: "[fixture] Module 1 EN" }));

    const vi = loadContentGraphFromDir(root, "vi");
    const en = loadContentGraphFromDir(root, "en");

    expect(vi[0].levels[0].modules[0].title).toBe("[fixture] Module 1");
    expect(en[0].levels[0].modules[0].title).toBe("[fixture] Module 1 EN");
    expect(en[0].levels[0].modules[0].xp).toBe(100); // unchanged from base
  });

  it("does NOT discover a `.en.json` sidecar overlay as its own standalone module (both filenames end in '.json' and start with 'module-')", () => {
    const root = makeTmpDir();
    writeValidPlanet(root);
    const levelDir = path.join(root, "planet-1", "level-1.1");
    writeFileSync(path.join(levelDir, "module-1.1.1.en.json"), JSON.stringify({ title: "[fixture] Module 1 EN" }));

    const vi = loadContentGraphFromDir(root, "vi");
    const en = loadContentGraphFromDir(root, "en");

    // Exactly 1 module either way — the overlay must never be counted as a
    // 2nd module, nor fail its own schema validation as a bare `{title}` object.
    expect(vi[0].levels[0].modules).toHaveLength(1);
    expect(en[0].levels[0].modules).toHaveLength(1);
  });

  it("returns vi content unchanged (no overlay lookup at all) when locale defaults to 'vi' and no .en.json sidecar exists anywhere", () => {
    const root = makeTmpDir();
    writeValidPlanet(root);
    const result = loadContentGraphFromDir(root);
    expect(result[0].levels[0].modules[0].title).toBe("[fixture] Module 1");
  });

  it("throws on a module.json that fails schema validation (fail loud on authored-content bugs)", () => {
    const root = makeTmpDir();
    const planetDir = path.join(root, "planet-1");
    const levelDir = path.join(planetDir, "level-1.1");
    mkdirSync(levelDir, { recursive: true });
    writeFileSync(
      path.join(planetDir, "planet.json"),
      JSON.stringify({ id: "planet-1", slug: "planet-1", order: 1, title: "P", subtitle: "s", theme: "t" })
    );
    writeFileSync(path.join(levelDir, "level.json"), JSON.stringify({ id: "1.1", order: 1, title: "L", objective: "o" }));
    writeFileSync(path.join(levelDir, "module-broken.json"), JSON.stringify({ id: "broken" })); // missing required fields

    expect(() => loadContentGraphFromDir(root)).toThrow(/schema validation/);
  });
});

describe("loadBadgeDefinitionsFromFile", () => {
  it("returns [] when the file doesn't exist (badge metadata is optional)", () => {
    const result = loadBadgeDefinitionsFromFile(path.join(tmpdir(), "qe-badges-does-not-exist-xyz.json"));
    expect(result).toEqual([]);
  });

  it("parses a valid BadgeDefinition[] file", () => {
    const root = makeTmpDir();
    const filePath = path.join(root, "badges.json");
    writeFileSync(
      filePath,
      JSON.stringify([{ id: "b1", name: "[fixture] Badge", icon: "🏅", description: "desc" }])
    );
    expect(loadBadgeDefinitionsFromFile(filePath)).toEqual([
      { id: "b1", name: "[fixture] Badge", icon: "🏅", description: "desc" },
    ]);
  });

  it("throws on a badges.json that fails schema validation", () => {
    const root = makeTmpDir();
    const filePath = path.join(root, "badges.json");
    writeFileSync(filePath, JSON.stringify([{ id: "b1" }])); // missing required fields
    expect(() => loadBadgeDefinitionsFromFile(filePath)).toThrow(/schema validation/);
  });
});
