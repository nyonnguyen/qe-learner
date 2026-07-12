import { describe, expect, it } from "vitest";

import { toDlcModuleStatus } from "../dlc";

// docs/DESIGN.md §46.3/§46.4 — DLC modules are exposed as ONLY 2 statuses,
// never LOCKED/COMING_SOON/IN_PROGRESS (unlike the core `ModuleNavStatus`
// used by the 6 Hành Tinh chính).
describe("toDlcModuleStatus", () => {
  it("maps 'COMPLETED' to 'COMPLETED'", () => {
    expect(toDlcModuleStatus("COMPLETED")).toBe("COMPLETED");
  });

  it("maps 'IN_PROGRESS' to 'AVAILABLE' (never exposes IN_PROGRESS for DLC)", () => {
    expect(toDlcModuleStatus("IN_PROGRESS")).toBe("AVAILABLE");
  });

  it("maps 'LOCKED' to 'AVAILABLE' (DLC has no gate — a stray LOCKED row would still surface as playable)", () => {
    expect(toDlcModuleStatus("LOCKED")).toBe("AVAILABLE");
  });

  it("maps undefined (no ModuleProgress row at all) to 'AVAILABLE'", () => {
    expect(toDlcModuleStatus(undefined)).toBe("AVAILABLE");
  });
});
