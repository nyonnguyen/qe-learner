import { describe, expect, it } from "vitest";

import { averageBestScoresByModule } from "../module-score";

describe("averageBestScoresByModule", () => {
  it("averages best-per-activity scores grouped by moduleId", () => {
    const result = averageBestScoresByModule([
      { moduleId: "m1", bestScore: 80 },
      { moduleId: "m1", bestScore: 100 },
      { moduleId: "m2", bestScore: 50 },
    ]);

    expect(result).toEqual({ m1: 90, m2: 50 });
  });

  it("a single-activity module's score is just that activity's best score", () => {
    const result = averageBestScoresByModule([{ moduleId: "m1", bestScore: 70 }]);
    expect(result).toEqual({ m1: 70 });
  });

  it("returns an empty object for no scores (never invents a 0)", () => {
    expect(averageBestScoresByModule([])).toEqual({});
  });
});
