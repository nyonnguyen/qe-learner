import { describe, expect, it } from "vitest";

import type { OrderDndActivity } from "../order-dnd";
import { gradeOrderDnd } from "../order-dnd";

const activity: OrderDndActivity = {
  id: "a1",
  type: "order-dnd",
  title: "[fixture] Order",
  xp: 30,
  prompt: "[fixture] Put the steps in order.",
  grading: { mode: "rule", passingScore: 70 },
  items: [
    { id: "s1", label: "Step 1" },
    { id: "s2", label: "Step 2" },
    { id: "s3", label: "Step 3" },
    { id: "s4", label: "Step 4" },
  ],
};

describe("gradeOrderDnd", () => {
  it("scores 100/passed=true for the exact declared order", () => {
    const result = gradeOrderDnd(activity, { orderedIds: ["s1", "s2", "s3", "s4"] });
    expect(result).toEqual({ score: 100, passed: true, feedback: { correctCount: 4, totalCount: 4 } });
  });

  it("scores 0 for a fully reversed order (boundary: fully wrong)", () => {
    const result = gradeOrderDnd(activity, { orderedIds: ["s4", "s3", "s2", "s1"] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("gives partial credit for a partially-correct order", () => {
    const result = gradeOrderDnd(activity, { orderedIds: ["s1", "s2", "s4", "s3"] });
    expect(result.score).toBe(Math.round((2 / 4) * 100));
    expect(result.passed).toBe(false);
  });

  it("scores 0 with an empty orderedIds array (boundary: nothing ordered)", () => {
    const result = gradeOrderDnd(activity, { orderedIds: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { correctCount: 0, totalCount: 4 } });
  });

  it("does not throw/crash with a shorter orderedIds array than items", () => {
    const result = gradeOrderDnd(activity, { orderedIds: ["s1"] });
    expect(result.score).toBe(Math.round((1 / 4) * 100));
  });

  it("treats a malformed answer as an empty order instead of throwing", () => {
    const result = gradeOrderDnd(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });

  it("boundary: minimal 2-item list, single swap needed", () => {
    const twoItems: OrderDndActivity = {
      ...activity,
      items: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
      ],
    };
    expect(gradeOrderDnd(twoItems, { orderedIds: ["a", "b"] }).passed).toBe(true);
    expect(gradeOrderDnd(twoItems, { orderedIds: ["b", "a"] }).passed).toBe(false);
  });
});
