import { describe, expect, it } from "vitest";

import type { ContentModule } from "@/schemas/content";
import { toClientSafeModule } from "../index";

const SECRET_CORRECT_IMPL = "function subjectUnderTest(price, pct) { return Math.max(0, price - price * (pct / 100)); }";
const SECRET_BUGGY_IMPL = "function subjectUnderTest(price, pct) { return price - price * (pct / 100); }";

const moduleWithCodeSandbox: ContentModule = {
  id: "m1",
  order: 1,
  title: "[fixture] Module",
  track: "both",
  objective: ["[fixture] objective"],
  theory: { source: "inline", value: "[fixture] theory" },
  xp: 60,
  activities: [
    {
      id: "a1",
      type: "reading",
      title: "[fixture] Reading",
      xp: 20,
      prompt: "[fixture]",
      grading: { mode: "rule", passingScore: 70 },
      body: { source: "inline", value: "[fixture] body" },
    },
    {
      id: "a2",
      type: "code-sandbox",
      title: "[fixture] Code sandbox",
      xp: 40,
      prompt: "[fixture] Viết test.",
      grading: { mode: "sandbox-exec", passingScore: 70 },
      language: "javascript",
      starterCode: "assert(subjectUnderTest(100, 10) === 90, \"...\");",
      subjectDescription: "[fixture] mô tả hàm",
      subjectCorrectImpl: SECRET_CORRECT_IMPL,
      subjectBuggyImpl: SECRET_BUGGY_IMPL,
    },
  ],
};

describe("toClientSafeModule", () => {
  it("strips subjectCorrectImpl/subjectBuggyImpl from a code-sandbox activity", () => {
    const safe = toClientSafeModule(moduleWithCodeSandbox);
    const codeSandboxActivity = safe.activities.find((a) => a.type === "code-sandbox");
    expect(codeSandboxActivity).toBeDefined();
    expect(codeSandboxActivity).not.toHaveProperty("subjectCorrectImpl");
    expect(codeSandboxActivity).not.toHaveProperty("subjectBuggyImpl");
  });

  it("keeps every client-safe field of the code-sandbox activity intact", () => {
    const safe = toClientSafeModule(moduleWithCodeSandbox);
    const codeSandboxActivity = safe.activities.find((a) => a.type === "code-sandbox");
    expect(codeSandboxActivity).toMatchObject({
      id: "a2",
      type: "code-sandbox",
      title: "[fixture] Code sandbox",
      xp: 40,
      prompt: "[fixture] Viết test.",
      grading: { mode: "sandbox-exec", passingScore: 70 },
      language: "javascript",
      starterCode: "assert(subjectUnderTest(100, 10) === 90, \"...\");",
      subjectDescription: "[fixture] mô tả hàm",
    });
  });

  it("leaves every non-code-sandbox activity completely untouched", () => {
    const safe = toClientSafeModule(moduleWithCodeSandbox);
    const reading = safe.activities.find((a) => a.type === "reading");
    expect(reading).toEqual(moduleWithCodeSandbox.activities[0]);
  });

  it("the serialized JSON payload (as it would cross a server->client RSC boundary) never contains the secret implementation source", () => {
    const safe = toClientSafeModule(moduleWithCodeSandbox);
    const serialized = JSON.stringify(safe);
    expect(serialized).not.toContain(SECRET_CORRECT_IMPL);
    expect(serialized).not.toContain(SECRET_BUGGY_IMPL);
    expect(serialized).not.toContain("subjectCorrectImpl");
    expect(serialized).not.toContain("subjectBuggyImpl");
    // Sanity check the test itself isn't vacuous — the ORIGINAL module really
    // does contain the secrets before stripping.
    expect(JSON.stringify(moduleWithCodeSandbox)).toContain(SECRET_CORRECT_IMPL);
  });

  it("preserves every module-level field other than activities", () => {
    const safe = toClientSafeModule(moduleWithCodeSandbox);
    expect(safe.id).toBe("m1");
    expect(safe.order).toBe(1);
    expect(safe.title).toBe("[fixture] Module");
    expect(safe.track).toBe("both");
    expect(safe.xp).toBe(60);
  });

  it("passes through a module with no code-sandbox activities unchanged", () => {
    const readingOnly: ContentModule = { ...moduleWithCodeSandbox, activities: [moduleWithCodeSandbox.activities[0]] };
    const safe = toClientSafeModule(readingOnly);
    expect(safe).toEqual(readingOnly);
  });
});
