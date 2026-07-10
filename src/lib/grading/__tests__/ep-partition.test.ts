import { describe, expect, it } from "vitest";

import type { EpPartitionActivity } from "../ep-partition";
import { gradeEpPartition } from "../ep-partition";

const activity: EpPartitionActivity = {
  id: "a1",
  type: "ep-partition",
  title: "[fixture] EP",
  xp: 30,
  prompt: "[fixture] Assign each value to its equivalence partition.",
  grading: { mode: "rule", passingScore: 70 },
  domainDescription: "[fixture] 1-100",
  partitions: [
    { id: "valid", label: "Valid", valid: true },
    { id: "invalid", label: "Invalid", valid: false },
  ],
  values: [
    { id: "v1", value: "50", partitionId: "valid" },
    { id: "v2", value: "150", partitionId: "invalid" },
    { id: "v3", value: "-1", partitionId: "invalid" },
  ],
};

describe("gradeEpPartition", () => {
  it("scores 100/passed=true when every value is assigned to its correct partition", () => {
    const result = gradeEpPartition(activity, {
      assignments: [
        { valueId: "v1", partitionId: "valid" },
        { valueId: "v2", partitionId: "invalid" },
        { valueId: "v3", partitionId: "invalid" },
      ],
    });
    expect(result).toEqual({ score: 100, passed: true, feedback: { correctCount: 3, totalCount: 3 } });
  });

  it("scores 0 when every value is assigned to the wrong partition (boundary: fully wrong)", () => {
    const result = gradeEpPartition(activity, {
      assignments: [
        { valueId: "v1", partitionId: "invalid" },
        { valueId: "v2", partitionId: "valid" },
        { valueId: "v3", partitionId: "valid" },
      ],
    });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("gives partial credit for a mix of correct/wrong assignments", () => {
    const result = gradeEpPartition(activity, {
      assignments: [
        { valueId: "v1", partitionId: "valid" },
        { valueId: "v2", partitionId: "valid" },
        { valueId: "v3", partitionId: "invalid" },
      ],
    });
    expect(result.score).toBe(Math.round((2 / 3) * 100));
  });

  it("scores 0 with an empty assignments array (boundary: nothing assigned)", () => {
    const result = gradeEpPartition(activity, { assignments: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { correctCount: 0, totalCount: 3 } });
  });

  it("treats a malformed answer as no assignments instead of throwing", () => {
    const result = gradeEpPartition(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
