import { describe, expect, it, vi } from "vitest";

const { cookiesMock } = vi.hoisted(() => ({ cookiesMock: vi.fn() }));

vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));

describe("getRequestLocale()", () => {
  it("returns 'en' when the qe-locale cookie is exactly 'en'", async () => {
    cookiesMock.mockResolvedValue({ get: () => ({ value: "en" }) });
    const { getRequestLocale } = await import("../server");
    expect(await getRequestLocale()).toBe("en");
  });

  it("falls back to 'vi' when the cookie is missing", async () => {
    cookiesMock.mockResolvedValue({ get: () => undefined });
    const { getRequestLocale } = await import("../server");
    expect(await getRequestLocale()).toBe("vi");
  });

  it("falls back to 'vi' for a garbled cookie value", async () => {
    cookiesMock.mockResolvedValue({ get: () => ({ value: "fr" }) });
    const { getRequestLocale } = await import("../server");
    expect(await getRequestLocale()).toBe("vi");
  });

  it("falls back to 'vi' for the exact string 'vi'", async () => {
    cookiesMock.mockResolvedValue({ get: () => ({ value: "vi" }) });
    const { getRequestLocale } = await import("../server");
    expect(await getRequestLocale()).toBe("vi");
  });
});
