import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { isAdminEmail } from "../admin";

const ORIGINAL_ADMIN_EMAILS = process.env.ADMIN_EMAILS;

describe("isAdminEmail", () => {
  beforeEach(() => {
    process.env.ADMIN_EMAILS = "Admin@Example.com, second@example.com";
  });

  afterEach(() => {
    process.env.ADMIN_EMAILS = ORIGINAL_ADMIN_EMAILS;
  });

  it("returns true for an exact-case match", () => {
    expect(isAdminEmail("second@example.com")).toBe(true);
  });

  it("is case-insensitive", () => {
    expect(isAdminEmail("ADMIN@EXAMPLE.COM")).toBe(true);
  });

  it("trims whitespace on both the allowlist entries and the input", () => {
    expect(isAdminEmail("  second@example.com  ")).toBe(true);
  });

  it("returns false for an email not in the allowlist", () => {
    expect(isAdminEmail("not-admin@example.com")).toBe(false);
  });

  it("returns false for null/undefined", () => {
    expect(isAdminEmail(null)).toBe(false);
    expect(isAdminEmail(undefined)).toBe(false);
  });

  it("returns false for everyone when ADMIN_EMAILS is unset/empty", () => {
    process.env.ADMIN_EMAILS = "";
    expect(isAdminEmail("admin@example.com")).toBe(false);
    delete process.env.ADMIN_EMAILS;
    expect(isAdminEmail("admin@example.com")).toBe(false);
  });
});
