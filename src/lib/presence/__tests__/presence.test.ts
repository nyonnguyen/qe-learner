import { describe, expect, it } from "vitest";

import { PRESENCE_WINDOW_MS, formatLastSeen, isOnline, moduleIdFromPath } from "../index";

const NOW = new Date("2026-07-25T10:00:00.000Z");

describe("isOnline", () => {
  it("is true inside the presence window and false outside it", () => {
    expect(isOnline(new Date(NOW.getTime() - 1_000), NOW)).toBe(true);
    expect(isOnline(new Date(NOW.getTime() - (PRESENCE_WINDOW_MS - 1)), NOW)).toBe(true);
    expect(isOnline(new Date(NOW.getTime() - PRESENCE_WINDOW_MS), NOW)).toBe(false);
    expect(isOnline(new Date(NOW.getTime() - 60 * 60_000), NOW)).toBe(false);
  });

  it("treats a never-seen or unparseable timestamp as offline", () => {
    expect(isOnline(null, NOW)).toBe(false);
    expect(isOnline(undefined, NOW)).toBe(false);
    expect(isOnline("not a date", NOW)).toBe(false);
  });

  it("counts a future timestamp as online (clock skew between instances)", () => {
    expect(isOnline(new Date(NOW.getTime() + 30_000), NOW)).toBe(true);
  });

  it("accepts an ISO string as well as a Date", () => {
    expect(isOnline(new Date(NOW.getTime() - 5_000).toISOString(), NOW)).toBe(true);
  });
});

describe("moduleIdFromPath", () => {
  it("extracts the module id from both module-player routes", () => {
    expect(moduleIdFromPath("/module/2.1.3")).toBe("2.1.3");
    expect(moduleIdFromPath("/dlc/module/dlc7-bias-brand-provenance-1")).toBe("dlc7-bias-brand-provenance-1");
    expect(moduleIdFromPath("/module/2.1.3/")).toBe("2.1.3");
    expect(moduleIdFromPath("/module/2.1.3?x=1#y")).toBe("2.1.3");
  });

  it("returns null on pages that are not a module player", () => {
    for (const path of ["/map", "/profile", "/rooms/abc", "/dlc", "/module", "/module/2.1.3/extra", "", null, undefined]) {
      expect(moduleIdFromPath(path as string), String(path)).toBeNull();
    }
  });

  it("refuses absurdly long ids from a hostile client", () => {
    expect(moduleIdFromPath(`/module/${"x".repeat(200)}`)).toBeNull();
  });
});

describe("formatLastSeen", () => {
  it("formats the buckets a dashboard actually shows", () => {
    expect(formatLastSeen(null, NOW)).toBe("chưa bao giờ");
    expect(formatLastSeen(new Date(NOW.getTime() - 10_000), NOW)).toBe("vừa xong");
    expect(formatLastSeen(new Date(NOW.getTime() - 5 * 60_000), NOW)).toBe("5 phút trước");
    expect(formatLastSeen(new Date(NOW.getTime() - 3 * 60 * 60_000), NOW)).toBe("3 giờ trước");
    expect(formatLastSeen(new Date(NOW.getTime() - 2 * 24 * 60 * 60_000), NOW)).toBe("2 ngày trước");
  });
});
