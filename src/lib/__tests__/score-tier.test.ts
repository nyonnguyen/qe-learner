import { describe, expect, it } from "vitest";

import { getScoreTier } from "../score-tier";

// Tier colours are the board palette's semantic tokens (docs/DESIGN.md §60), not
// raw Tailwind hues: ok / signal / power / fault. The assertions below check the
// token, so a future palette tweak stays free while a tier being wired to the
// wrong *meaning* (e.g. a perfect score rendered as a fault) still fails.
describe("getScoreTier", () => {
  it("100 -> perfect (ok/green, has an icon)", () => {
    const info = getScoreTier(100);
    expect(info.tier).toBe("perfect");
    expect(info.badgeClassName).toContain("ok");
    expect(info.icon).toBeDefined();
  });

  it("80-99 -> great (signal/cyan), no icon", () => {
    expect(getScoreTier(80).tier).toBe("great");
    expect(getScoreTier(99).tier).toBe("great");
    expect(getScoreTier(80).badgeClassName).toContain("signal");
    expect(getScoreTier(80).icon).toBeUndefined();
  });

  it("50-79 -> pass (power/amber)", () => {
    expect(getScoreTier(50).tier).toBe("pass");
    expect(getScoreTier(79).tier).toBe("pass");
    expect(getScoreTier(50).badgeClassName).toContain("power");
  });

  it("0-49 -> needs-work (fault/red)", () => {
    expect(getScoreTier(0).tier).toBe("needs-work");
    expect(getScoreTier(49).tier).toBe("needs-work");
    expect(getScoreTier(0).badgeClassName).toContain("fault");
  });
});
