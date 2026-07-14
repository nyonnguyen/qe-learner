import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock Prisma singleton (`@/lib/db`) — không cần DB thật cho unit test logic
// authorize(). Regression test cho bug account-takeover: xem
// docs/lessons/LESSONS-LEARNED.md [2026-07-04] "ENABLE_DEV_LOGIN mặc định '1'
// ... = cửa hậu chiếm tài khoản".
const findUnique = vi.fn();
const create = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => findUnique(...args),
      create: (...args: unknown[]) => create(...args),
    },
  },
}));

describe("authorizeDevLogin (dev-login hardening)", () => {
  const ORIGINAL_ADMIN_EMAILS = process.env.ADMIN_EMAILS;

  beforeEach(() => {
    findUnique.mockReset();
    create.mockReset();
    process.env.ADMIN_EMAILS = "dev@qe-learner.local,new-dev@qe-learner.local";
  });

  afterEach(() => {
    process.env.ADMIN_EMAILS = ORIGINAL_ADMIN_EMAILS;
  });

  it("refuses login when no email is provided (no more default fallback)", async () => {
    const { authorizeDevLogin } = await import("../dev-login");
    const result = await authorizeDevLogin({});

    expect(result).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("refuses login when the email is not in the ADMIN_EMAILS allowlist", async () => {
    const { authorizeDevLogin } = await import("../dev-login");
    const result = await authorizeDevLogin({ email: "random-beta-user@example.com" });

    expect(result).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("refuses login when the email already belongs to a user with a linked OAuth account", async () => {
    findUnique.mockResolvedValueOnce({
      id: "user-real-1",
      email: "dev@qe-learner.local",
      name: "Real OAuth User",
      accounts: [{ id: "acc-1", provider: "google" }],
    });

    const { authorizeDevLogin } = await import("../dev-login");
    const result = await authorizeDevLogin({ email: "dev@qe-learner.local" });

    expect(result).toBeNull();
    // Không được phép "chiếm" tài khoản thật — không gọi create() cho user mới.
    expect(create).not.toHaveBeenCalled();
  });

  it("allows dev-login to reuse an existing throwaway account with no linked OAuth accounts", async () => {
    findUnique.mockResolvedValueOnce({
      id: "user-dev-1",
      email: "dev@qe-learner.local",
      name: "Dev User",
      accounts: [],
    });

    const { authorizeDevLogin } = await import("../dev-login");
    const result = await authorizeDevLogin({ email: "dev@qe-learner.local" });

    expect(result).toEqual({
      id: "user-dev-1",
      email: "dev@qe-learner.local",
      name: "Dev User",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("creates a new throwaway user when the allowlisted email does not exist yet", async () => {
    findUnique.mockResolvedValueOnce(null);
    create.mockResolvedValueOnce({
      id: "user-new-1",
      email: "new-dev@qe-learner.local",
      name: "New Dev",
    });

    const { authorizeDevLogin } = await import("../dev-login");
    const result = await authorizeDevLogin({
      email: "new-dev@qe-learner.local",
      name: "New Dev",
    });

    expect(create).toHaveBeenCalledWith({
      data: { email: "new-dev@qe-learner.local", name: "New Dev" },
    });
    expect(result).toEqual({
      id: "user-new-1",
      email: "new-dev@qe-learner.local",
      name: "New Dev",
    });
  });
});
