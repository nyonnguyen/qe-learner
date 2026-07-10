import { describe, expect, it } from "vitest";

import { devFixtureContentGraph } from "@/content/__fixtures__/dev-content-graph";
import { computeUnlockState } from "../unlock";
import { computePlanetMapNodes, TOTAL_PLANET_SLOTS } from "../planet-map";

// The dev fixture has exactly 3 planets (order 1, 2, 3 — see
// dev-content-graph.test.ts "has 3 planets"). The Phase 1 UX rule (§6.5) is
// that the map ALWAYS shows 6 nodes regardless of how much real content
// exists — this test locks in the padding behavior against the REAL fixture
// (not a hand-rolled mock), plus a synthetic-planets case for the aggregation
// rules in isolation.
describe("computePlanetMapNodes", () => {
  it("always returns 6 nodes for a fresh user against the real dev fixture", () => {
    const moduleStatus = computeUnlockState(devFixtureContentGraph, [], []);
    const nodes = computePlanetMapNodes(devFixtureContentGraph, moduleStatus);

    expect(nodes).toHaveLength(TOTAL_PLANET_SLOTS);
    expect(nodes.map((n) => n.order)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("planet-fixture-alpha (order 1) is clickable/AVAILABLE for a fresh user (first module open)", () => {
    const moduleStatus = computeUnlockState(devFixtureContentGraph, [], []);
    const nodes = computePlanetMapNodes(devFixtureContentGraph, moduleStatus);

    const alpha = nodes.find((n) => n.order === 1)!;
    expect(alpha.slug).toBe("planet-fixture-alpha");
    expect(alpha.status).toBe("AVAILABLE");
    expect(alpha.clickable).toBe(true);
  });

  it("planet-fixture-gamma-coming-soon (order 3, zero levels) is COMING_SOON and not clickable", () => {
    const moduleStatus = computeUnlockState(devFixtureContentGraph, [], []);
    const nodes = computePlanetMapNodes(devFixtureContentGraph, moduleStatus);

    const gamma = nodes.find((n) => n.order === 3)!;
    expect(gamma.slug).toBe("planet-fixture-gamma-coming-soon");
    expect(gamma.status).toBe("COMING_SOON");
    expect(gamma.clickable).toBe(false);
  });

  it("pads orders 4-6 (no content at all) as non-clickable synthetic COMING_SOON placeholders", () => {
    const moduleStatus = computeUnlockState(devFixtureContentGraph, [], []);
    const nodes = computePlanetMapNodes(devFixtureContentGraph, moduleStatus);

    for (const order of [4, 5, 6]) {
      const node = nodes.find((n) => n.order === order)!;
      expect(node.slug).toBeNull();
      expect(node.status).toBe("COMING_SOON");
      expect(node.clickable).toBe(false);
      expect(node.title).toBe(`Hành tinh ${order}`);
    }
  });

  it("a planet becomes COMPLETED once every module across every level is COMPLETED", () => {
    const moduleStatus = new Map([
      ["fxa-1-1", "COMPLETED"],
      ["fxa-1-2", "COMPLETED"],
      ["fxa-2-1", "COMPLETED"],
      ["fxa-2-2", "COMPLETED"],
    ] as const);
    const nodes = computePlanetMapNodes(devFixtureContentGraph, moduleStatus);
    const alpha = nodes.find((n) => n.order === 1)!;
    expect(alpha.status).toBe("COMPLETED");
    expect(alpha.clickable).toBe(true);
  });

  it("a planet is IN_PROGRESS when at least one module is completed/in-progress but not all", () => {
    const moduleStatus = new Map([
      ["fxa-1-1", "COMPLETED"],
      ["fxa-1-2", "LOCKED"],
      ["fxa-2-1", "LOCKED"],
      ["fxa-2-2", "LOCKED"],
    ] as const);
    const nodes = computePlanetMapNodes(devFixtureContentGraph, moduleStatus);
    const alpha = nodes.find((n) => n.order === 1)!;
    expect(alpha.status).toBe("IN_PROGRESS");
  });

  it("(defensive) a planet with every module LOCKED renders LOCKED and non-clickable", () => {
    const moduleStatus = new Map([
      ["fxa-1-1", "LOCKED"],
      ["fxa-1-2", "LOCKED"],
      ["fxa-2-1", "LOCKED"],
      ["fxa-2-2", "LOCKED"],
    ] as const);
    const nodes = computePlanetMapNodes(devFixtureContentGraph, moduleStatus);
    const alpha = nodes.find((n) => n.order === 1)!;
    expect(alpha.status).toBe("LOCKED");
    expect(alpha.clickable).toBe(false);
  });
});
