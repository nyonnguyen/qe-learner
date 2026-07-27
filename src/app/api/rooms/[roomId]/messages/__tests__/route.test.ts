import { beforeEach, describe, expect, it, vi } from "vitest";

// docs/DESIGN.md §59.9 — the core invariant of the discussion layer: a
// non-member gets **404** (not 403, which would confirm the room exists), and
// admins get no bypass. Tested for BOTH verbs, since read and write are
// separate code paths.
const auth = vi.fn();
const roomMemberFindUnique = vi.fn();
const roomMemberUpdate = vi.fn();
const roomMemberFindMany = vi.fn();
const roomMessageFindMany = vi.fn();
const roomMessageFindFirst = vi.fn();
const roomMessageCreate = vi.fn();
const userFindUniqueOrThrow = vi.fn();
const transaction = vi.fn();
const notifyRoomMessage = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/notifications", () => ({
  notifyRoomMessage: (...args: unknown[]) => notifyRoomMessage(...args),
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    roomMember: {
      findUnique: (...args: unknown[]) => roomMemberFindUnique(...args),
      update: (...args: unknown[]) => roomMemberUpdate(...args),
      findMany: (...args: unknown[]) => roomMemberFindMany(...args),
    },
    roomMessage: {
      findMany: (...args: unknown[]) => roomMessageFindMany(...args),
      findFirst: (...args: unknown[]) => roomMessageFindFirst(...args),
      create: (...args: unknown[]) => roomMessageCreate(...args),
    },
    user: { findUniqueOrThrow: (...args: unknown[]) => userFindUniqueOrThrow(...args) },
    $transaction: (...args: unknown[]) => transaction(...args),
  },
}));

const MEMBER = {
  id: "member-1",
  role: "MEMBER" as const,
  lastReadAt: null,
  room: { id: "room-1", name: "Nhóm ôn tập", description: null, archivedAt: null },
};

function params() {
  return { params: Promise.resolve({ roomId: "room-1" }) };
}

function postRequest(body: unknown) {
  return new Request("http://localhost/api/rooms/room-1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/rooms/[roomId]/messages", () => {
  beforeEach(() => {
    for (const mock of [
      auth,
      roomMemberFindUnique,
      roomMemberUpdate,
      roomMemberFindMany,
      roomMessageFindMany,
      roomMessageFindFirst,
      roomMessageCreate,
      userFindUniqueOrThrow,
      transaction,
      notifyRoomMessage,
    ]) {
      mock.mockReset();
    }
    // `$transaction([...])` with an array resolves each promise in order.
    transaction.mockImplementation((operations: Promise<unknown>[]) => Promise.all(operations));
    // ADMIN_EMAILS is set to prove it grants nothing here.
    process.env.ADMIN_EMAILS = "admin@example.com";
  });

  describe("GET", () => {
    it("401s without a session", async () => {
      auth.mockResolvedValueOnce(null);
      const { GET } = await import("../route");
      const response = await GET(new Request("http://localhost/api/rooms/room-1/messages"), params());
      expect(response.status).toBe(401);
      expect(roomMessageFindMany).not.toHaveBeenCalled();
    });

    it("404s (not 403) for a signed-in non-member, and reads no messages", async () => {
      auth.mockResolvedValueOnce({ user: { id: "outsider", email: "outsider@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce(null);
      const { GET } = await import("../route");
      const response = await GET(new Request("http://localhost/api/rooms/room-1/messages"), params());
      expect(response.status).toBe(404);
      expect(roomMessageFindMany).not.toHaveBeenCalled();
    });

    it("404s for an ADMIN who is not a member — admin is not a backdoor", async () => {
      auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce(null);
      const { GET } = await import("../route");
      const response = await GET(new Request("http://localhost/api/rooms/room-1/messages"), params());
      expect(response.status).toBe(404);
      expect(roomMessageFindMany).not.toHaveBeenCalled();
    });

    it("returns the newest messages oldest-first for a member", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1", email: "learner@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce(MEMBER);
      // Route asks DESC when there's no cursor, then reverses.
      roomMessageFindMany.mockResolvedValueOnce([
        { id: "m2", body: "sau", createdAt: new Date("2026-07-25T10:01:00Z"), userId: "u2", user: { name: "Bảo", email: null, image: null } },
        { id: "m1", body: "trước", createdAt: new Date("2026-07-25T10:00:00Z"), userId: "u1", user: { name: "An", email: null, image: null } },
      ]);

      const { GET } = await import("../route");
      const response = await GET(new Request("http://localhost/api/rooms/room-1/messages"), params());
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.messages.map((m: { id: string }) => m.id)).toEqual(["m1", "m2"]);
      expect(json.messages[0].mine).toBe(true);
      expect(json.messages[1].mine).toBe(false);
      expect(json.messages[1].authorName).toBe("Bảo");
    });
  });

  describe("POST", () => {
    function mockSuccessfulSend() {
      roomMessageCreate.mockResolvedValueOnce({
        id: "m3",
        body: "chào cả nhóm",
        createdAt: new Date("2026-07-25T10:02:00Z"),
      });
      userFindUniqueOrThrow.mockResolvedValueOnce({ name: "An", email: "an@example.com" });
      roomMemberFindMany.mockResolvedValueOnce([{ userId: "u2" }, { userId: "u3" }]);
      roomMemberUpdate.mockResolvedValueOnce({});
    }

    it("401s without a session", async () => {
      auth.mockResolvedValueOnce(null);
      const { POST } = await import("../route");
      const response = await POST(postRequest({ body: "hi" }), params());
      expect(response.status).toBe(401);
      expect(roomMessageCreate).not.toHaveBeenCalled();
    });

    it("404s for a non-member and creates no message", async () => {
      auth.mockResolvedValueOnce({ user: { id: "outsider", email: "outsider@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce(null);
      const { POST } = await import("../route");
      const response = await POST(postRequest({ body: "hi" }), params());
      expect(response.status).toBe(404);
      expect(roomMessageCreate).not.toHaveBeenCalled();
      expect(notifyRoomMessage).not.toHaveBeenCalled();
    });

    it("400s on an empty or whitespace-only message", async () => {
      const { POST } = await import("../route");

      auth.mockResolvedValueOnce({ user: { id: "u1", email: "a@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce(MEMBER);
      expect((await POST(postRequest({ body: "" }), params())).status).toBe(400);

      auth.mockResolvedValueOnce({ user: { id: "u1", email: "a@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce(MEMBER);
      expect((await POST(postRequest({ body: "   " }), params())).status).toBe(400);

      expect(roomMessageCreate).not.toHaveBeenCalled();
    });

    it("409s when the room is archived", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1", email: "a@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce({
        ...MEMBER,
        room: { ...MEMBER.room, archivedAt: new Date() },
      });
      const { POST } = await import("../route");
      const response = await POST(postRequest({ body: "hi" }), params());
      expect(response.status).toBe(409);
      expect(roomMessageCreate).not.toHaveBeenCalled();
    });

    it("stores the message and notifies the OTHER members only", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1", email: "an@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce(MEMBER);
      mockSuccessfulSend();

      const { POST } = await import("../route");
      const response = await POST(postRequest({ body: "  chào cả nhóm  " }), params());
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.message).toMatchObject({ id: "m3", mine: true, authorName: "An" });
      // Trimmed before storing.
      expect(roomMessageCreate.mock.calls[0][0].data.body).toBe("chào cả nhóm");
      expect(notifyRoomMessage).toHaveBeenCalledWith(
        expect.objectContaining({ roomId: "room-1", senderUserId: "u1", recipientUserIds: ["u2", "u3"] })
      );
      // Sending counts as reading for the author.
      expect(roomMemberUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ where: { roomId_userId: { roomId: "room-1", userId: "u1" } } })
      );
    });

    it("still returns 201 when notification writing fails — a sent message is not lost", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1", email: "an@example.com" } });
      roomMemberFindUnique.mockResolvedValueOnce(MEMBER);
      mockSuccessfulSend();
      notifyRoomMessage.mockRejectedValueOnce(new Error("db down"));

      const { POST } = await import("../route");
      const response = await POST(postRequest({ body: "chào cả nhóm" }), params());
      expect(response.status).toBe(201);
    });
  });
});
