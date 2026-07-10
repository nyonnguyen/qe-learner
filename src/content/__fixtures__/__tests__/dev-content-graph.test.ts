import { describe, expect, it } from "vitest";

import { PlanetSchema } from "@/schemas/content";
import { devFixtureContentGraph } from "../dev-content-graph";

// The fixture graph exists to develop/test the game engine + progress API
// against the exact shape of src/schemas/content.ts (see the big comment at
// the top of dev-content-graph.ts). This test locks in that contract: normal
// fixture planets must be valid content, while the "coming soon" planet must
// NOT be — that mismatch (zero levels) is precisely the §6.5 signal the
// unlock engine treats as COMING_SOON.
describe("devFixtureContentGraph", () => {
  it("has 3 planets", () => {
    expect(devFixtureContentGraph).toHaveLength(3);
  });

  it("planet-fixture-alpha and planet-fixture-beta validate against PlanetSchema", () => {
    const [alpha, beta] = devFixtureContentGraph;
    expect(PlanetSchema.safeParse(alpha).success).toBe(true);
    expect(PlanetSchema.safeParse(beta).success).toBe(true);
  });

  it("planet-fixture-gamma-coming-soon intentionally FAILS PlanetSchema (zero levels = no content authored yet)", () => {
    const gamma = devFixtureContentGraph[2];
    const result = PlanetSchema.safeParse(gamma);
    expect(result.success).toBe(false);
  });
});
