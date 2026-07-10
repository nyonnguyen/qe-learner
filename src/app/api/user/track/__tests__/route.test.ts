import { beforeEach, describe, expect, it, vi } from "vitest";

// Mirrors the mocking style used in src/app/api/progress/__tests__/state.test.ts.
const auth = vi.fn();
const userUpdate = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { update: (...args: unknown[]) => userUpdate(...args) },
  },
}));

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/user/track", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/user/track", () => {
  beforeEach(() => {
    auth.mockReset();
    userUpdate.mockReset();
  });

  it("rejects unauthenticated requests with 401 and never touches the DB", async () => {
    auth.mockResolvedValueOnce(null);

    const { PATCH } = await import("../route");
    const response = await PATCH(makeRequest({ track: "A" }));

    expect(response.status).toBe(401);
    expect(userUpdate).not.toHaveBeenCalled();
  });

  it("rejects an invalid track value with 400 and never touches the DB", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });

    const { PATCH } = await import("../route");
    const response = await PATCH(makeRequest({ track: "C" }));

    expect(response.status).toBe(400);
    expect(userUpdate).not.toHaveBeenCalled();
  });

  it("updates the signed-in user's track and returns it", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    userUpdate.mockResolvedValueOnce({ track: "B" });

    const { PATCH } = await import("../route");
    const response = await PATCH(makeRequest({ track: "B" }));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.track).toBe("B");
    expect(userUpdate).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { track: "B" },
      select: { track: true },
    });
  });

  it("allows changing track again later (settings use case — no 'already chosen' guard)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    userUpdate.mockResolvedValueOnce({ track: "A" });

    const { PATCH } = await import("../route");
    const response = await PATCH(makeRequest({ track: "A" }));

    expect(response.status).toBe(200);
    expect(userUpdate).toHaveBeenCalledTimes(1);
  });
});
