import { describe, expect, it } from "vitest";

import type { DecisionTableActivity } from "../decision-table";
import { gradeDecisionTable } from "../decision-table";

const activity: DecisionTableActivity = {
  id: "a1",
  type: "decision-table",
  title: "[fixture] Decision table",
  xp: 30,
  prompt: "[fixture] Fill in the action values for each rule.",
  grading: { mode: "rule", passingScore: 70 },
  conditions: ["VIP", "Order > 100"],
  actions: ["Free shipping", "10% discount"],
  rules: [
    { id: "rule-1", conditionValues: [true, true], actionValues: [true, true] },
    { id: "rule-2", conditionValues: [false, true], actionValues: [true, false] },
  ],
};

describe("gradeDecisionTable", () => {
  it("scores 100/passed=true when every action cell is correct", () => {
    const result = gradeDecisionTable(activity, {
      ruleActionValues: [
        { ruleId: "rule-1", actionValues: [true, true] },
        { ruleId: "rule-2", actionValues: [true, false] },
      ],
    });
    expect(result).toEqual({ score: 100, passed: true, feedback: { correctCount: 4, totalCount: 4 } });
  });

  it("scores 0 when every action cell is wrong (boundary: fully wrong)", () => {
    const result = gradeDecisionTable(activity, {
      ruleActionValues: [
        { ruleId: "rule-1", actionValues: [false, false] },
        { ruleId: "rule-2", actionValues: [false, true] },
      ],
    });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("gives partial credit at the action-cell level, not per-rule", () => {
    const result = gradeDecisionTable(activity, {
      ruleActionValues: [
        { ruleId: "rule-1", actionValues: [true, false] }, // 1/2 correct
        { ruleId: "rule-2", actionValues: [true, false] }, // 2/2 correct
      ],
    });
    expect(result.score).toBe(Math.round((3 / 4) * 100));
  });

  it("scores 0 with an empty ruleActionValues array (boundary: nothing filled)", () => {
    const result = gradeDecisionTable(activity, { ruleActionValues: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { correctCount: 0, totalCount: 4 } });
  });

  it("treats a malformed answer as no rule values instead of throwing", () => {
    const result = gradeDecisionTable(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
