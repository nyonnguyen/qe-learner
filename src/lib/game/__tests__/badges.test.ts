import { describe, expect, it } from "vitest";

import { devFixtureContentGraph } from "@/content/__fixtures__/dev-content-graph";
import type { BadgeDefinition } from "@/schemas/content";
import { buildBadgeCollection, evaluateBadges, FALLBACK_BADGE_ICON, resolveBadgeDefinition } from "../badges";

describe("evaluateBadges", () => {
  it("awards nothing when nothing is completed yet", () => {
    const badges = evaluateBadges({ planets: devFixtureContentGraph, moduleStatus: new Map(), existingBadgeIds: [] });
    expect(badges).toEqual([]);
  });

  it("awards a module-level badge once that specific module is COMPLETED", () => {
    const moduleStatus = new Map([["fxa-2-2", "COMPLETED"]]); // carries badgeId "badge-fixture-alpha-level-2"
    const badges = evaluateBadges({ planets: devFixtureContentGraph, moduleStatus, existingBadgeIds: [] });
    expect(badges).toEqual(["badge-fixture-alpha-level-2"]);
  });

  it("does NOT award the module badge when the module isn't COMPLETED yet (negative case)", () => {
    const moduleStatus = new Map([["fxa-2-2", "IN_PROGRESS"]]);
    const badges = evaluateBadges({ planets: devFixtureContentGraph, moduleStatus, existingBadgeIds: [] });
    expect(badges).toEqual([]);
  });

  it("awards the planet-completion badge only once EVERY module across every level of that planet is COMPLETED", () => {
    const allButOneComplete = new Map([
      ["fxa-1-1", "COMPLETED"],
      ["fxa-1-2", "COMPLETED"],
      ["fxa-2-1", "COMPLETED"],
      ["fxa-2-2", "IN_PROGRESS"], // last module not done yet
    ]);
    const partial = evaluateBadges({ planets: devFixtureContentGraph, moduleStatus: allButOneComplete, existingBadgeIds: [] });
    expect(partial).not.toContain("badge-fixture-alpha-complete");

    const allComplete = new Map([
      ["fxa-1-1", "COMPLETED"],
      ["fxa-1-2", "COMPLETED"],
      ["fxa-2-1", "COMPLETED"],
      ["fxa-2-2", "COMPLETED"],
    ]);
    const full = evaluateBadges({ planets: devFixtureContentGraph, moduleStatus: allComplete, existingBadgeIds: [] });
    expect(full).toEqual(
      expect.arrayContaining(["badge-fixture-alpha-complete", "badge-fixture-alpha-level-2"])
    );
  });

  it("is idempotent: never re-awards a badge already present in existingBadgeIds", () => {
    const allComplete = new Map([
      ["fxa-1-1", "COMPLETED"],
      ["fxa-1-2", "COMPLETED"],
      ["fxa-2-1", "COMPLETED"],
      ["fxa-2-2", "COMPLETED"],
    ]);
    const badges = evaluateBadges({
      planets: devFixtureContentGraph,
      moduleStatus: allComplete,
      existingBadgeIds: ["badge-fixture-alpha-complete", "badge-fixture-alpha-level-2"],
    });
    expect(badges).toEqual([]);
  });

  it("boundary: a coming-soon planet (zero modules) can never satisfy its own planet-completion badge via vacuous truth", () => {
    // planet-fixture-gamma-coming-soon has `levels: []` and no `badge` field,
    // so this also implicitly covers "planet has no badge field at all".
    const badges = evaluateBadges({ planets: devFixtureContentGraph, moduleStatus: new Map(), existingBadgeIds: [] });
    expect(badges).not.toContain(undefined);
  });
});

describe("resolveBadgeDefinition (§15.2 DESIGN.md — badge metadata fallback)", () => {
  const definitions: BadgeDefinition[] = [
    { id: "badge-x", name: "Badge X", icon: "🥇", description: "Earned X." },
  ];

  it("returns the matching definition when the id is authored", () => {
    expect(resolveBadgeDefinition("badge-x", definitions)).toEqual(definitions[0]);
  });

  it("falls back to name=id + default icon, without throwing, when the id has no definition", () => {
    expect(resolveBadgeDefinition("badge-not-authored-yet", definitions)).toEqual({
      id: "badge-not-authored-yet",
      name: "badge-not-authored-yet",
      icon: FALLBACK_BADGE_ICON,
      description: "",
    });
  });

  it("falls back the same way against an empty definitions list", () => {
    expect(() => resolveBadgeDefinition("anything", [])).not.toThrow();
    expect(resolveBadgeDefinition("anything", []).icon).toBe(FALLBACK_BADGE_ICON);
  });
});

describe("buildBadgeCollection (§15.4 DESIGN.md — /profile badge grid source list)", () => {
  const definitions: BadgeDefinition[] = [
    { id: "badge-a", name: "Badge A", icon: "🅰️", description: "Earned A." },
    { id: "badge-b", name: "Badge B", icon: "🅱️", description: "Earned B." },
  ];

  it("includes every authored definition, marked earned=false, when nothing is earned yet", () => {
    const collection = buildBadgeCollection(definitions, []);
    expect(collection).toHaveLength(2);
    expect(collection.every((b) => b.earned === false)).toBe(true);
  });

  it("marks earned badges earned=true and sorts them first", () => {
    const collection = buildBadgeCollection(definitions, ["badge-b"]);
    expect(collection[0]).toMatchObject({ id: "badge-b", earned: true });
    expect(collection[1]).toMatchObject({ id: "badge-a", earned: false });
  });

  it("includes an earned badge id that has no authored definition (fallback), instead of dropping it", () => {
    const collection = buildBadgeCollection(definitions, ["badge-not-authored"]);
    const fallbackEntry = collection.find((b) => b.id === "badge-not-authored");
    expect(fallbackEntry).toMatchObject({ id: "badge-not-authored", name: "badge-not-authored", earned: true });
  });

  it("never lists the same badge id twice, even if it's both authored and earned", () => {
    const collection = buildBadgeCollection(definitions, ["badge-a", "badge-a"]);
    expect(collection.filter((b) => b.id === "badge-a")).toHaveLength(1);
  });

  it("returns an empty list when there are no definitions and nothing earned", () => {
    expect(buildBadgeCollection([], [])).toEqual([]);
  });
});
