import { describe, expect, it } from "vitest";

import { getScoreTier } from "../score-tier";

describe("getScoreTier", () => {
  it("100 -> perfect (emerald, has an icon)", () => {
    const info = getScoreTier(100);
    expect(info.tier).toBe("perfect");
    expect(info.badgeClassName).toContain("emerald");
    expect(info.icon).toBeDefined();
  });

  it("80-99 -> great (sky), no icon", () => {
    expect(getScoreTier(80).tier).toBe("great");
    expect(getScoreTier(99).tier).toBe("great");
    expect(getScoreTier(80).badgeClassName).toContain("sky");
    expect(getScoreTier(80).icon).toBeUndefined();
  });

  it("50-79 -> pass (amber)", () => {
    expect(getScoreTier(50).tier).toBe("pass");
    expect(getScoreTier(79).tier).toBe("pass");
    expect(getScoreTier(50).badgeClassName).toContain("amber");
  });

  it("0-49 -> needs-work (rose)", () => {
    expect(getScoreTier(0).tier).toBe("needs-work");
    expect(getScoreTier(49).tier).toBe("needs-work");
    expect(getScoreTier(0).badgeClassName).toContain("rose");
  });
});
