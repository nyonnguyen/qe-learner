import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const userFindUniqueOrThrow = vi.fn();
const userUpdate = vi.fn();
const encrypt = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUniqueOrThrow: (...args: unknown[]) => userFindUniqueOrThrow(...args),
      update: (...args: unknown[]) => userUpdate(...args),
    },
  },
}));
vi.mock("@/lib/crypto/secret-box", () => ({ encrypt: (...args: unknown[]) => encrypt(...args) }));

function makeRequest(method: string, body?: unknown) {
  return new Request("http://localhost/api/settings/ai-key", {
    method,
    ...(body !== undefined
      ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
}

describe("/api/settings/ai-key", () => {
  beforeEach(() => {
    auth.mockReset();
    userFindUniqueOrThrow.mockReset();
    userUpdate.mockReset();
    encrypt.mockReset();
  });

  describe("GET", () => {
    it("rejects unauthenticated requests with 401", async () => {
      auth.mockResolvedValueOnce(null);
      const { GET } = await import("../route");
      const response = await GET();
      expect(response.status).toBe(401);
    });

    it("returns {configured:false, provider:null} when no BYOK key is set", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1" } });
      userFindUniqueOrThrow.mockResolvedValueOnce({ aiKeyEncrypted: null, aiKeyProvider: null });

      const { GET } = await import("../route");
      const response = await GET();
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ configured: false, provider: null });
    });

    it("returns {configured:true, provider} but NEVER the ciphertext/plaintext key, even though the DB row has a real secret", async () => {
      const REAL_SECRET_MARKER = "sk-super-secret-do-not-leak-1234567890";
      auth.mockResolvedValueOnce({ user: { id: "u1" } });
      userFindUniqueOrThrow.mockResolvedValueOnce({
        aiKeyEncrypted: `iv-b64:tag-b64:${REAL_SECRET_MARKER}-ciphertext-b64`,
        aiKeyProvider: "claude",
      });

      const { GET } = await import("../route");
      const response = await GET();
      const body = await response.json();
      const serialized = JSON.stringify(body);

      expect(response.status).toBe(200);
      expect(body).toEqual({ configured: true, provider: "claude" });
      expect(serialized).not.toContain(REAL_SECRET_MARKER);
      expect(serialized).not.toContain("iv-b64");
      expect(serialized).not.toContain("aiKeyEncrypted");
    });
  });

  describe("PUT", () => {
    it("rejects unauthenticated requests with 401 and never touches the DB", async () => {
      auth.mockResolvedValueOnce(null);
      const { PUT } = await import("../route");
      const response = await PUT(makeRequest("PUT", { provider: "claude", apiKey: "sk-x" }));
      expect(response.status).toBe(401);
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it("rejects an invalid provider with 400", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1" } });
      const { PUT } = await import("../route");
      const response = await PUT(makeRequest("PUT", { provider: "not-a-provider", apiKey: "sk-x" }));
      expect(response.status).toBe(400);
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it("rejects an empty apiKey with 400", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1" } });
      const { PUT } = await import("../route");
      const response = await PUT(makeRequest("PUT", { provider: "claude", apiKey: "" }));
      expect(response.status).toBe(400);
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it("encrypts the key before persisting and never returns the plaintext/ciphertext in the response", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1" } });
      encrypt.mockReturnValueOnce("iv-b64:tag-b64:ciphertext-b64");

      const { PUT } = await import("../route");
      const response = await PUT(makeRequest("PUT", { provider: "gemini", apiKey: "sk-real-secret-key" }));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(encrypt).toHaveBeenCalledWith("sk-real-secret-key");
      expect(userUpdate).toHaveBeenCalledWith({
        where: { id: "u1" },
        data: { aiKeyEncrypted: "iv-b64:tag-b64:ciphertext-b64", aiKeyProvider: "gemini" },
      });
      expect(body).toEqual({ configured: true, provider: "gemini" });
      expect(JSON.stringify(body)).not.toContain("sk-real-secret-key");
      expect(JSON.stringify(body)).not.toContain("ciphertext-b64");
    });
  });

  describe("DELETE", () => {
    it("rejects unauthenticated requests with 401 and never touches the DB", async () => {
      auth.mockResolvedValueOnce(null);
      const { DELETE } = await import("../route");
      const response = await DELETE();
      expect(response.status).toBe(401);
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it("clears the BYOK key and returns to the shared-key state", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1" } });
      const { DELETE } = await import("../route");
      const response = await DELETE();

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ configured: false, provider: null });
      expect(userUpdate).toHaveBeenCalledWith({
        where: { id: "u1" },
        data: { aiKeyEncrypted: null, aiKeyProvider: null },
      });
    });
  });
});
