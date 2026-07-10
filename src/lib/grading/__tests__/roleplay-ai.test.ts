import { describe, expect, it } from "vitest";

import type { RoleplayAiActivity } from "../roleplay-ai";
import { gradeRoleplayAi } from "../roleplay-ai";

const activity: RoleplayAiActivity = {
  id: "a1",
  type: "roleplay-ai",
  title: "[fixture] Roleplay",
  xp: 30,
  prompt: "[fixture] Trình bày bug với dev ảo",
  grading: { mode: "rule", passingScore: 70 },
  persona: "[fixture] Dev bận rộn",
  scenario: "[fixture] scenario",
  goals: ["[fixture] goal"],
};

describe("gradeRoleplayAi", () => {
  it("passes with score 100 once the conversation is ended with at least 1 message", () => {
    const result = gradeRoleplayAi(activity, { ended: true, messageCount: 3 });
    expect(result).toEqual({ score: 100, passed: true, feedback: { ended: true, messageCount: 3 } });
  });

  it("does not pass if the conversation isn't marked ended yet", () => {
    const result = gradeRoleplayAi(activity, { ended: false, messageCount: 3 });
    expect(result.passed).toBe(false);
    expect(result.score).toBe(0);
  });

  it("does not pass with 0 messages, even if marked ended (boundary)", () => {
    const result = gradeRoleplayAi(activity, { ended: true, messageCount: 0 });
    expect(result.passed).toBe(false);
  });

  it("treats a malformed answer as not-passed instead of throwing", () => {
    const result = gradeRoleplayAi(activity, { wrongField: true });
    expect(result).toEqual({ score: 0, passed: false, feedback: { ended: false, messageCount: 0 } });
  });
});
