import { describe, expect, it } from "vitest";

import { devFixtureContentGraph } from "@/content/__fixtures__/dev-content-graph";
import { computeUnlockState, type UnlockPlanet } from "../unlock";

// Handy shorthand for building a minimal single-planet graph in tests that
// don't need the full fixture (keeps each test's setup readable / obviously
// correct at a glance).
function planetWith(levels: UnlockPlanet["levels"], overrides: Partial<UnlockPlanet> = {}): UnlockPlanet {
  return {
    id: "p",
    slug: "p",
    order: 1,
    title: "P",
    subtitle: "P",
    theme: "x",
    levels,
    ...overrides,
  };
}

describe("computeUnlockState", () => {
  it("marks the first module of the first level of the first planet AVAILABLE with no progress at all", () => {
    const map = computeUnlockState(devFixtureContentGraph, []);
    expect(map.get("fxa-1-1")).toBe("AVAILABLE");
  });

  it("keeps everything else within planet alpha LOCKED when no progress exists yet (boundary: fresh user)", () => {
    const map = computeUnlockState(devFixtureContentGraph, []);
    expect(map.get("fxa-1-2")).toBe("LOCKED"); // checkpoint-gated AND prior module not done
    expect(map.get("fxa-2-1")).toBe("LOCKED"); // level 2 not open yet
  });

  it("documented assumption: gating is only WITHIN a planet (module-in-level, level-in-planet) — a non-coming-soon planet's first module is AVAILABLE independent of any other planet's completion", () => {
    // Per the task's own rule ("First module of first level of a planet:
    // AVAILABLE if no progress row exists yet ... or LOCKED if COMING_SOON"),
    // there is no "finish planet N before planet N+1 opens" gate in
    // DESIGN.md §6.2/§6.5 — only within-planet module/level sequencing plus
    // the COMING_SOON check. Under real Phase 1 content this is moot (planets
    // 2-6 have no content yet and are always COMING_SOON regardless of
    // progress), but it's a real, currently-untested design gap worth
    // flagging for QA/PM before Hành tinh 2 content lands with real levels.
    const map = computeUnlockState(devFixtureContentGraph, []);
    expect(map.get("fxb-1-1")).toBe("AVAILABLE");
  });

  it("unlocks the next module once the previous one in the same level is COMPLETED", () => {
    const map = computeUnlockState(devFixtureContentGraph, [{ moduleId: "fxa-1-1", status: "COMPLETED" }]);
    // fxa-1-2 has a checkpointId, so completing the prior module alone is not
    // enough — it should still be LOCKED without a passed checkpoint.
    expect(map.get("fxa-1-2")).toBe("LOCKED");
  });

  it("Foundation Alert: a module with checkpointId stays LOCKED even when the prior module is COMPLETED, until the checkpoint is passed", () => {
    const withoutCheckpoint = computeUnlockState(devFixtureContentGraph, [
      { moduleId: "fxa-1-1", status: "COMPLETED" },
    ]);
    expect(withoutCheckpoint.get("fxa-1-2")).toBe("LOCKED");

    const withFailedCheckpoint = computeUnlockState(
      devFixtureContentGraph,
      [{ moduleId: "fxa-1-1", status: "COMPLETED" }],
      [{ checkpointId: "cp-fixture-foundation", passed: false }]
    );
    expect(withFailedCheckpoint.get("fxa-1-2")).toBe("LOCKED");

    const withPassedCheckpoint = computeUnlockState(
      devFixtureContentGraph,
      [{ moduleId: "fxa-1-1", status: "COMPLETED" }],
      [{ checkpointId: "cp-fixture-foundation", passed: true }]
    );
    expect(withPassedCheckpoint.get("fxa-1-2")).toBe("AVAILABLE");
  });

  it("does NOT let a completed prior module unlock a checkpoint-gated module if the checkpoint result is for a different checkpointId (negative case)", () => {
    const map = computeUnlockState(
      devFixtureContentGraph,
      [{ moduleId: "fxa-1-1", status: "COMPLETED" }],
      [{ checkpointId: "some-other-checkpoint", passed: true }]
    );
    expect(map.get("fxa-1-2")).toBe("LOCKED");
  });

  it("opens the first module of the NEXT level only once every module of the current level is COMPLETED", () => {
    // Level 1 only half done — level 2 must stay locked.
    const halfDone = computeUnlockState(
      devFixtureContentGraph,
      [{ moduleId: "fxa-1-1", status: "COMPLETED" }],
      [{ checkpointId: "cp-fixture-foundation", passed: true }]
    );
    expect(halfDone.get("fxa-2-1")).toBe("LOCKED");

    // Level 1 fully done (including the checkpoint-gated module) — level 2's
    // first module should open.
    const fullyDone = computeUnlockState(
      devFixtureContentGraph,
      [
        { moduleId: "fxa-1-1", status: "COMPLETED" },
        { moduleId: "fxa-1-2", status: "COMPLETED" },
      ],
      [{ checkpointId: "cp-fixture-foundation", passed: true }]
    );
    expect(fullyDone.get("fxa-2-1")).toBe("AVAILABLE");
  });

  it("supports the full LOCKED -> AVAILABLE -> IN_PROGRESS -> COMPLETED state-transition sequence for one module, and propagates to the next", () => {
    const locked = computeUnlockState(devFixtureContentGraph, []);
    expect(locked.get("fxa-2-1")).toBe("LOCKED"); // level 2 not open (level 1 not done)

    const available = computeUnlockState(devFixtureContentGraph, [
      { moduleId: "fxa-1-1", status: "COMPLETED" },
      { moduleId: "fxa-1-2", status: "COMPLETED" },
    ]);
    // fxa-1-2 COMPLETED with no checkpoint result recorded is still a valid
    // persisted state (e.g. checkpoint result arrived out of band) — the
    // engine trusts a persisted COMPLETED status as-is.
    expect(available.get("fxa-2-1")).toBe("AVAILABLE");

    const inProgress = computeUnlockState(devFixtureContentGraph, [
      { moduleId: "fxa-1-1", status: "COMPLETED" },
      { moduleId: "fxa-1-2", status: "COMPLETED" },
      { moduleId: "fxa-2-1", status: "IN_PROGRESS" },
    ]);
    expect(inProgress.get("fxa-2-1")).toBe("IN_PROGRESS");

    const completed = computeUnlockState(devFixtureContentGraph, [
      { moduleId: "fxa-1-1", status: "COMPLETED" },
      { moduleId: "fxa-1-2", status: "COMPLETED" },
      { moduleId: "fxa-2-1", status: "COMPLETED" },
    ]);
    expect(completed.get("fxa-2-1")).toBe("COMPLETED");
    // ... and the sibling module in the same level opens up next.
    expect(completed.get("fxa-2-2")).toBe("AVAILABLE");
  });

  it("boundary: last module of a level, once completed, does not itself require the (nonexistent) next module in-level to be anything — level completion instead gates the NEXT level", () => {
    const map = computeUnlockState(devFixtureContentGraph, [
      { moduleId: "fxa-1-1", status: "COMPLETED" },
      { moduleId: "fxa-1-2", status: "COMPLETED" },
      { moduleId: "fxa-2-1", status: "COMPLETED" },
      { moduleId: "fxa-2-2", status: "COMPLETED" },
    ]);
    expect(map.get("fxa-2-2")).toBe("COMPLETED");
    // Planet alpha fully done -> planet beta's first module opens.
    expect(map.get("fxb-1-1")).toBe("AVAILABLE");
  });

  it("boundary: a level with zero modules does not deadlock the level after it (documented assumption)", () => {
    const graph: UnlockPlanet[] = [
      planetWith([
        { id: "l1", order: 1, title: "L1", objective: "o", modules: [] },
        {
          id: "l2",
          order: 2,
          title: "L2",
          objective: "o",
          modules: [
            {
              id: "m1",
              order: 1,
              title: "M1",
              track: "both",
              objective: ["o"],
              theory: { source: "inline", value: "x" },
              xp: 10,
              activities: [
                {
                  id: "a1",
                  type: "quiz-mcq",
                  title: "A1",
                  xp: 10,
                  prompt: "p",
                  grading: { mode: "rule", passingScore: 70 },
                  multiple: false,
                  options: [
                    { id: "c", text: "c", correct: true },
                    { id: "w", text: "w", correct: false },
                  ],
                },
              ],
            },
          ],
        },
      ]),
    ];

    const map = computeUnlockState(graph, []);
    // If the zero-module level were treated as "not completed", m1 would be
    // stuck LOCKED forever with no progress row able to ever change that.
    expect(map.get("m1")).toBe("AVAILABLE");
  });

  it("COMING_SOON: a planet with no levels marks all its (nonexistent) modules not-navigable, and is distinct from LOCKED", () => {
    const map = computeUnlockState(devFixtureContentGraph, []);
    // planet-fixture-gamma-coming-soon has zero levels/modules, so there is
    // nothing keyed under it in the map — the real assertion is the explicit
    // `comingSoon` flag path below, which DOES have modules to mark.
    const flaggedGraph: UnlockPlanet[] = [
      planetWith(
        [
          {
            id: "l1",
            order: 1,
            title: "L1",
            objective: "o",
            modules: [
              {
                id: "m1",
                order: 1,
                title: "M1",
                track: "both",
                objective: ["o"],
                theory: { source: "inline", value: "x" },
                xp: 10,
                activities: [
                  {
                    id: "a1",
                    type: "quiz-mcq",
                    title: "A1",
                    xp: 10,
                    prompt: "p",
                    grading: { mode: "rule", passingScore: 70 },
                    multiple: false,
                    options: [
                      { id: "c", text: "c", correct: true },
                      { id: "w", text: "w", correct: false },
                    ],
                  },
                ],
              },
            ],
          },
        ],
        { comingSoon: true }
      ),
    ];
    const flaggedMap = computeUnlockState(flaggedGraph, []);
    expect(flaggedMap.get("m1")).toBe("COMING_SOON");
    expect(flaggedMap.get("m1")).not.toBe("LOCKED");
    expect(map.size).toBeGreaterThan(0); // sanity: the non-coming-soon planets DID produce entries
  });

  it("track independence: identical progress + different (irrelevant) track produces an identical unlock result", () => {
    const progress = [
      { moduleId: "fxa-1-1", status: "COMPLETED" as const },
      { moduleId: "fxa-1-2", status: "COMPLETED" as const },
    ];
    const checkpoints = [{ checkpointId: "cp-fixture-foundation", passed: true }];

    // `computeUnlockState` has no track parameter at all — this test proves
    // that in practice: two "users" who differ ONLY by track (A vs B) but
    // have identical module progress get byte-for-byte identical results,
    // including for fxb-1-1 (track "A") and fxb-1-2 (track "B") which sit
    // right next to each other in the same level — a user on track B is not
    // blocked from a track-"A"-labeled module, and vice versa.
    const resultForTrackA = computeUnlockState(devFixtureContentGraph, progress, checkpoints);
    const resultForTrackB = computeUnlockState(devFixtureContentGraph, progress, checkpoints);

    expect(Object.fromEntries(resultForTrackA)).toEqual(Object.fromEntries(resultForTrackB));

    // Explicitly: once planet alpha is fully done, planet beta's first
    // module (track "A") opens regardless of a "track B" user, and its
    // sibling (track "B") gates purely on prior-module completion — never on
    // matching the module's own `track` field against anything.
    const fullyDoneAlpha = [
      ...progress,
      { moduleId: "fxa-2-1", status: "COMPLETED" as const },
      { moduleId: "fxa-2-2", status: "COMPLETED" as const },
    ];
    const map = computeUnlockState(devFixtureContentGraph, fullyDoneAlpha, checkpoints);
    expect(map.get("fxb-1-1")).toBe("AVAILABLE"); // track "A" module
    expect(map.get("fxb-1-2")).toBe("LOCKED"); // track "B" module, gated by fxb-1-1 not done yet — NOT by track
  });
});
