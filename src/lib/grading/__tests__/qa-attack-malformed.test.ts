import { describe, expect, it } from "vitest";
import type { Activity } from "@/schemas/content";
import { gradeActivity } from "../index";

const base = { xp: 30, prompt: "p", grading: { mode: "rule" as const, passingScore: 70 } };

const activities: Activity[] = [
  { id: "r1", type: "reading", title: "r", ...base, body: { source: "inline", value: "x" } },
  { id: "q1", type: "quiz-mcq", title: "q", ...base, multiple: false, options: [{ id: "c", text: "C", correct: true }] },
  { id: "f1", type: "flashcard", title: "f", ...base, cards: [{ id: "c1", front: "F", back: "B" }] },
  { id: "m1", type: "quiz-match", title: "m", ...base, pairs: [{ id: "p1", left: "L", right: "R" }] },
  { id: "o1", type: "order-dnd", title: "o", ...base, items: [{ id: "i1", label: "I1" }, { id: "i2", label: "I2" }] },
  { id: "e1", type: "ep-partition", title: "e", ...base, domainDescription: "d", partitions: [{ id: "pt1", label: "Valid", valid: true }], values: [{ id: "v1", value: "V1", partitionId: "pt1" }] },
  { id: "b1", type: "bva-boundary", title: "b", ...base, fieldLabel: "Age", min: 18, max: 60, boundaryPoints: [{ id: "bp1", label: "min", value: 18, valid: true }] },
  { id: "p1", type: "pyramid-builder", title: "p", ...base, tiers: [{ id: "t1", label: "T1" }, { id: "t2", label: "T2" }], items: [{ id: "i1", label: "I1", correctTierId: "t1" }] },
  { id: "cs1", type: "case-study", title: "cs", ...base, scenario: { source: "inline", value: "x" }, issues: [{ id: "s1", text: "S1", isConflict: true }] },
  { id: "dt1", type: "decision-table", title: "dt", ...base, conditions: ["c1"], actions: ["a1"], rules: [{ id: "rule-1", conditionValues: [true], actionValues: [true] }] },
  { id: "sd1", type: "state-diagram", title: "sd", ...base, states: [{ id: "s1", label: "S1" }, { id: "s2", label: "S2" }], correctTransitions: [{ from: "s1", to: "s2" }] },
  { id: "tw1", type: "testcase-writer", title: "tw", ...base, template: ["Title", "Steps"] },
  { id: "br1", type: "bug-report", title: "br", ...base, requiredFields: ["Title", "Steps"] },
  { id: "rp1", type: "roleplay-ai", title: "rp", ...base, persona: "P", scenario: "S", goals: ["G"] },
  { id: "pw1", type: "prompt-writer", title: "pw", ...base, template: ["Role", "Task"] },
];

const evilPayloads: unknown[] = [
  null,
  undefined,
  42,
  "a string",
  true,
  [],
  [1, 2, 3],
  {},
  { __proto__: { polluted: true } },
  { toString: () => { throw new Error("boom"); } },
  { selectedOptionIds: null },
  { selectedOptionIds: "not-an-array" },
  { selectedOptionIds: [1, 2, 3] },
  { matches: [{ leftId: 1, rightId: {} }] },
  { orderedIds: new Array(100000).fill("x") },
  { assignments: [{ valueId: null, partitionId: undefined }] },
  { classifications: [{ pointId: "x", markedValid: "yes" }] },
  JSON.parse('{"__weird__": "\\u0000\\u0001"}'),
];

describe("QA attack: gradeActivity never throws on malformed/adversarial payloads (P1a)", () => {
  for (const activity of activities) {
    for (const payload of evilPayloads) {
      it(`type=${activity.type} payload=${JSON.stringify(payload)?.slice(0, 60)} -> no throw, safe result`, () => {
        let result;
        expect(() => {
          result = gradeActivity(activity, payload);
        }).not.toThrow();
        expect(typeof result!.score).toBe("number");
        expect(result!.score).toBeGreaterThanOrEqual(0);
        expect(result!.score).toBeLessThanOrEqual(100);
        expect(typeof result!.passed).toBe("boolean");
      });
    }
  }
});
