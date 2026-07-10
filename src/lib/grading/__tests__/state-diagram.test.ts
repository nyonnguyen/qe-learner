import { describe, expect, it } from "vitest";

import type { StateDiagramActivity } from "../state-diagram";
import { gradeStateDiagram } from "../state-diagram";

const activity: StateDiagramActivity = {
  id: "a1",
  type: "state-diagram",
  title: "[fixture] ATM state diagram",
  xp: 30,
  prompt: "[fixture] Build the valid transitions.",
  grading: { mode: "rule", passingScore: 70 },
  states: [
    { id: "idle", label: "Idle" },
    { id: "card-inserted", label: "Card inserted" },
    { id: "dispensing", label: "Dispensing" },
  ],
  correctTransitions: [
    { from: "idle", to: "card-inserted" },
    { from: "card-inserted", to: "dispensing" },
  ],
};

describe("gradeStateDiagram", () => {
  it("scores 100/passed=true when the submitted set exactly matches correctTransitions", () => {
    const result = gradeStateDiagram(activity, {
      transitions: [
        { from: "idle", to: "card-inserted" },
        { from: "card-inserted", to: "dispensing" },
      ],
    });
    expect(result).toEqual({ score: 100, passed: true, feedback: { matched: 2, extra: 0, totalCount: 2 } });
  });

  it("scores 0 with an empty transitions array (boundary: nothing built)", () => {
    const result = gradeStateDiagram(activity, { transitions: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { matched: 0, extra: 0, totalCount: 2 } });
  });

  it("gives partial credit for a subset of correct transitions", () => {
    const result = gradeStateDiagram(activity, { transitions: [{ from: "idle", to: "card-inserted" }] });
    expect(result.score).toBe(50);
  });

  it("subtracts for extra/wrong transitions instead of ignoring them (anti-gaming)", () => {
    const result = gradeStateDiagram(activity, {
      transitions: [
        { from: "idle", to: "card-inserted" },
        { from: "dispensing", to: "idle" }, // not a correct transition
      ],
    });
    expect(result).toEqual({ score: 0, passed: false, feedback: { matched: 1, extra: 1, totalCount: 2 } });
  });

  it("never scores below 0 even with many more extras than matches", () => {
    const result = gradeStateDiagram(activity, {
      transitions: [
        { from: "a", to: "b" },
        { from: "b", to: "c" },
        { from: "c", to: "d" },
      ],
    });
    expect(result.score).toBe(0);
  });

  it("treats a malformed answer as no transitions instead of throwing", () => {
    const result = gradeStateDiagram(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
