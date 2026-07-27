import { beforeEach, describe, expect, it, vi } from "vitest";

// docs/DESIGN.md §59.9 — the admin gate (401 -> 403) and the unsafe-link
// rejection are the two things that must never regress here.
const auth = vi.fn();
const userFindMany = vi.fn();
const notificationCreateMany = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findMany: (...args: unknown[]) => userFindMany(...args) },
    notification: { createMany: (...args: unknown[]) => notificationCreateMany(...args) },
  },
}));

function makeRequest(body?: unknown) {
  return new Request("http://localhost/api/admin/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
}

const VALID = { title: "Ôn lại EP", body: "Bạn nên xem lại module này.", target: "all" as const };

describe("POST /api/admin/notifications", () => {
  beforeEach(() => {
    auth.mockReset();
    userFindMany.mockReset();
    notificationCreateMany.mockReset();
    process.env.ADMIN_EMAILS = "admin@example.com";
    notificationCreateMany.mockResolvedValue({ count: 2 });
    userFindMany.mockResolvedValue([{ id: "u1" }, { id: "u2" }]);
  });

  it("rejects unauthenticated requests with 401 and writes nothing", async () => {
    auth.mockResolvedValueOnce(null);
    const { POST } = await import("../route");
    const response = await POST(makeRequest(VALID));
    expect(response.status).toBe(401);
    expect(notificationCreateMany).not.toHaveBeenCalled();
  });

  it("rejects a signed-in non-admin with 403 and writes nothing", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u9", email: "learner@example.com" } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest(VALID));
    expect(response.status).toBe(403);
    expect(notificationCreateMany).not.toHaveBeenCalled();
  });

  it("rejects an unsafe linkHref with 400 instead of silently dropping it", async () => {
    const { POST } = await import("../route");
    for (const linkHref of ["javascript:alert(1)", "//evil.example/x", "https://evil.example", "/module/../../etc"]) {
      auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
      const response = await POST(makeRequest({ ...VALID, linkHref }));
      expect(response.status, linkHref).toBe(400);
      const json = await response.json();
      expect(json.field).toBe("linkHref");
    }
    expect(notificationCreateMany).not.toHaveBeenCalled();
  });

  it("broadcasts to every user and records ADMIN_MESSAGE when there is no link", async () => {
    auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest(VALID));

    expect(response.status).toBe(201);
    const json = await response.json();
    expect(json).toMatchObject({ created: 2, type: "ADMIN_MESSAGE" });
    const rows = notificationCreateMany.mock.calls[0][0].data;
    expect(rows.map((r: { userId: string }) => r.userId)).toEqual(["u1", "u2"]);
    expect(rows[0]).toMatchObject({ type: "ADMIN_MESSAGE", linkHref: null, createdByUserId: "admin-1" });
  });

  it("becomes a RECOMMENDATION with the deep link when a safe link is given", async () => {
    auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ ...VALID, linkHref: "/module/1.2.1" }));

    expect(response.status).toBe(201);
    expect((await response.json()).type).toBe("RECOMMENDATION");
    expect(notificationCreateMany.mock.calls[0][0].data[0]).toMatchObject({
      type: "RECOMMENDATION",
      linkHref: "/module/1.2.1",
    });
  });

  it("targets only the selected users, and 400s when none of them exist", async () => {
    auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
    userFindMany.mockResolvedValueOnce([{ id: "u2" }]);
    const { POST } = await import("../route");
    const ok = await POST(makeRequest({ ...VALID, target: ["u2", "ghost"] }));
    expect(ok.status).toBe(201);
    expect(notificationCreateMany.mock.calls[0][0].data.map((r: { userId: string }) => r.userId)).toEqual(["u2"]);

    auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
    userFindMany.mockResolvedValueOnce([]);
    const bad = await POST(makeRequest({ ...VALID, target: ["ghost"] }));
    expect(bad.status).toBe(400);
  });

  it("rejects a malformed body with 400", async () => {
    auth.mockResolvedValue({ user: { id: "admin-1", email: "admin@example.com" } });
    const { POST } = await import("../route");
    expect((await POST(makeRequest({ title: "", body: "x", target: "all" }))).status).toBe(400);
    expect((await POST(makeRequest({ title: "x", body: "", target: "all" }))).status).toBe(400);
    expect((await POST(makeRequest({ title: "x", body: "y", target: [] }))).status).toBe(400);
  });
});
