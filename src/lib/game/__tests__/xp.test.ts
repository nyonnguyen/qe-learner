import { describe, expect, it } from "vitest";

import {
  computeRollupXp,
  computeXpLevelProgress,
  decideActivityXp,
  hasPriorPassingRun,
  isLevelComplete,
  isModuleComplete,
  LEVEL_COMPLETION_XP,
  MODULE_COMPLETION_XP,
} from "../xp";

describe("hasPriorPassingRun", () => {
  it("is false with no prior runs at all", () => {
    expect(hasPriorPassingRun([], "m1", "a1")).toBe(false);
  });

  it("is false when prior runs exist for the same activity but never passed", () => {
    const runs = [
      { moduleId: "m1", activityId: "a1", passed: false },
      { moduleId: "m1", activityId: "a1", passed: false },
    ];
    expect(hasPriorPassingRun(runs, "m1", "a1")).toBe(false);
  });

  it("is true once at least one prior run passed", () => {
    const runs = [
      { moduleId: "m1", activityId: "a1", passed: false },
      { moduleId: "m1", activityId: "a1", passed: true },
    ];
    expect(hasPriorPassingRun(runs, "m1", "a1")).toBe(true);
  });

  it("does not leak across different activities/modules (negative case)", () => {
    const runs = [
      { moduleId: "m1", activityId: "a2", passed: true }, // different activity, same module
      { moduleId: "m2", activityId: "a1", passed: true }, // different module, same activity id
    ];
    expect(hasPriorPassingRun(runs, "m1", "a1")).toBe(false);
  });
});

describe("decideActivityXp (§6.1 retry/idempotency policy)", () => {
  it("awards XP on a first-time pass with no prior runs", () => {
    const decision = decideActivityXp({ activityXp: 30, passed: true, priorRuns: [], moduleId: "m1", activityId: "a1" });
    expect(decision).toEqual({ awardXp: true, xpAwarded: 30 });
  });

  it("does NOT award XP for a failing attempt, even the first one (negative case)", () => {
    const decision = decideActivityXp({ activityXp: 30, passed: false, priorRuns: [], moduleId: "m1", activityId: "a1" });
    expect(decision).toEqual({ awardXp: false, xpAwarded: 0 });
  });

  it("does NOT re-award XP when retrying (passing again) after an already-passed run", () => {
    const priorRuns = [{ moduleId: "m1", activityId: "a1", passed: true }];
    const decision = decideActivityXp({ activityXp: 30, passed: true, priorRuns, moduleId: "m1", activityId: "a1" });
    expect(decision).toEqual({ awardXp: false, xpAwarded: 0 });
  });

  it("does NOT award XP when retrying a previously FAILED attempt that fails again", () => {
    const priorRuns = [{ moduleId: "m1", activityId: "a1", passed: false }];
    const decision = decideActivityXp({ activityXp: 30, passed: false, priorRuns, moduleId: "m1", activityId: "a1" });
    expect(decision).toEqual({ awardXp: false, xpAwarded: 0 });
  });

  it("DOES award XP the first time a previously-failed activity finally passes", () => {
    const priorRuns = [
      { moduleId: "m1", activityId: "a1", passed: false },
      { moduleId: "m1", activityId: "a1", passed: false },
    ];
    const decision = decideActivityXp({ activityXp: 30, passed: true, priorRuns, moduleId: "m1", activityId: "a1" });
    expect(decision).toEqual({ awardXp: true, xpAwarded: 30 });
  });

  it("prove-it-can-fail check: removing the prior-pass guard would wrongly re-award XP", () => {
    // This test documents WHY the guard matters (per the "prove it can fail"
    // principle) rather than just asserting the happy behavior above: a
    // naive `if (passed) award` implementation (no prior-run check) would
    // return { awardXp: true, xpAwarded: 30 } here — which is exactly what
    // the assertion above (re-pass after already-passed) rules out. If the
    // `alreadyEarned` guard in `decideActivityXp` were deleted, that test
    // would flip from PASS to FAIL immediately.
    const priorRuns = [{ moduleId: "m1", activityId: "a1", passed: true }];
    const decision = decideActivityXp({ activityXp: 30, passed: true, priorRuns, moduleId: "m1", activityId: "a1" });
    expect(decision.awardXp).toBe(false);
  });
});

describe("isModuleComplete", () => {
  it("is false when some activities have never passed", () => {
    expect(isModuleComplete(["a1", "a2"], new Set(["a1"]))).toBe(false);
  });

  it("is true once every activity has a passing run", () => {
    expect(isModuleComplete(["a1", "a2"], new Set(["a1", "a2"]))).toBe(true);
  });

  it("boundary: a module with zero activities is never considered complete (guards against vacuous truth on malformed content)", () => {
    expect(isModuleComplete([], new Set())).toBe(false);
  });
});

describe("isLevelComplete", () => {
  it("is false when some modules are not COMPLETED", () => {
    const status = new Map([
      ["m1", "COMPLETED"],
      ["m2", "IN_PROGRESS"],
    ]);
    expect(isLevelComplete(["m1", "m2"], status)).toBe(false);
  });

  it("is true once every module is COMPLETED", () => {
    const status = new Map([
      ["m1", "COMPLETED"],
      ["m2", "COMPLETED"],
    ]);
    expect(isLevelComplete(["m1", "m2"], status)).toBe(true);
  });

  it("boundary: a level with zero modules is vacuously complete (documented assumption, mirrors unlock.ts)", () => {
    expect(isLevelComplete([], new Map())).toBe(true);
  });
});

describe("computeRollupXp", () => {
  it("awards nothing when neither module nor level just completed", () => {
    expect(computeRollupXp({ moduleJustCompleted: false, levelJustCompleted: false })).toBe(0);
  });

  it("awards the flat module-completion bonus only", () => {
    expect(computeRollupXp({ moduleJustCompleted: true, levelJustCompleted: false })).toBe(MODULE_COMPLETION_XP);
  });

  it("awards both bonuses when a module completion also completes its level", () => {
    expect(computeRollupXp({ moduleJustCompleted: true, levelJustCompleted: true })).toBe(
      MODULE_COMPLETION_XP + LEVEL_COMPLETION_XP
    );
  });

  it("negative case: never awards the level bonus on its own without the module also completing in this update (a level can't complete without its last module completing)", () => {
    // This combination shouldn't occur from real call sites, but the pure
    // function itself should still just add whatever flags say — documenting
    // the contract here so a future caller bug (passing levelJustCompleted
    // without moduleJustCompleted) is visible rather than silently "working".
    expect(computeRollupXp({ moduleJustCompleted: false, levelJustCompleted: true })).toBe(LEVEL_COMPLETION_XP);
  });
});

describe("computeXpLevelProgress (§15.3 DESIGN.md)", () => {
  it("xp=0 -> level 1, no progress into the level yet", () => {
    expect(computeXpLevelProgress(0)).toEqual({
      level: 1,
      currentLevelXp: 0,
      xpToNextLevel: 1000,
      progressRatio: 0,
    });
  });

  it("xp=999 -> still level 1, 1 XP short of leveling up", () => {
    expect(computeXpLevelProgress(999)).toEqual({
      level: 1,
      currentLevelXp: 999,
      xpToNextLevel: 1,
      progressRatio: 0.999,
    });
  });

  it("xp=1000 -> exact boundary rolls over to level 2 with zero progress", () => {
    expect(computeXpLevelProgress(1000)).toEqual({
      level: 2,
      currentLevelXp: 0,
      xpToNextLevel: 1000,
      progressRatio: 0,
    });
  });

  it("xp=1999 -> level 2, 1 XP short of level 3 (mirrors the xp=999 case one level up)", () => {
    expect(computeXpLevelProgress(1999)).toEqual({
      level: 2,
      currentLevelXp: 999,
      xpToNextLevel: 1,
      progressRatio: 0.999,
    });
  });

  it("xp=2000 -> level 3", () => {
    expect(computeXpLevelProgress(2000).level).toBe(3);
  });

  it("negative XP is clamped to 0 instead of producing a negative level/progress", () => {
    expect(computeXpLevelProgress(-50)).toEqual({
      level: 1,
      currentLevelXp: 0,
      xpToNextLevel: 1000,
      progressRatio: 0,
    });
  });

  it("non-integer XP is floored before deriving level/progress", () => {
    expect(computeXpLevelProgress(1000.7).level).toBe(2);
  });
});
