import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const ORIGINAL_ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;
const REAL_KEY = "FB64aHeBRyE9JwTsCL0JfdeYks+mmML+MsNV6qi7BiA="; // 32 real random bytes, base64

describe("secret-box (AES-256-GCM)", () => {
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = REAL_KEY;
  });

  afterEach(() => {
    process.env.ENCRYPTION_KEY = ORIGINAL_ENCRYPTION_KEY;
  });

  it("round-trips: decrypt(encrypt(x)) === x, for a real BYOK-shaped API key string", async () => {
    const { encrypt, decrypt } = await import("../secret-box");
    const plaintext = "sk-ant-api03-fake-but-realistic-looking-key-1234567890abcdef";

    const packed = encrypt(plaintext);
    expect(packed).not.toContain(plaintext);
    expect(packed.split(":")).toHaveLength(3);

    expect(decrypt(packed)).toBe(plaintext);
  });

  it("produces a different ciphertext (different IV) each time, even for the same plaintext", async () => {
    const { encrypt } = await import("../secret-box");
    const a = encrypt("same-plaintext");
    const b = encrypt("same-plaintext");
    expect(a).not.toBe(b);
  });

  it("throws when the ciphertext has been tampered with (GCM auth tag catches it)", async () => {
    const { encrypt, decrypt } = await import("../secret-box");
    const packed = encrypt("sk-real-secret");
    const [iv, authTag, ciphertext] = packed.split(":");

    // Flip a byte in the ciphertext segment.
    const tamperedBuf = Buffer.from(ciphertext, "base64");
    tamperedBuf[0] = tamperedBuf[0] ^ 0xff;
    const tampered = [iv, authTag, tamperedBuf.toString("base64")].join(":");

    expect(() => decrypt(tampered)).toThrow();
  });

  it("throws when the auth tag has been tampered with", async () => {
    const { encrypt, decrypt } = await import("../secret-box");
    const packed = encrypt("sk-real-secret");
    const [iv, authTag, ciphertext] = packed.split(":");

    const tamperedTagBuf = Buffer.from(authTag, "base64");
    tamperedTagBuf[0] = tamperedTagBuf[0] ^ 0xff;
    const tampered = [iv, tamperedTagBuf.toString("base64"), ciphertext].join(":");

    expect(() => decrypt(tampered)).toThrow();
  });

  it("throws on malformed packed input (wrong number of segments)", async () => {
    const { decrypt } = await import("../secret-box");
    expect(() => decrypt("not-a-valid-packed-string")).toThrow();
    expect(() => decrypt("a:b")).toThrow();
    expect(() => decrypt("a:b:c:d")).toThrow();
  });

  it("throws a clear error when ENCRYPTION_KEY is missing", async () => {
    delete process.env.ENCRYPTION_KEY;
    const { encrypt } = await import("../secret-box");
    expect(() => encrypt("x")).toThrow(/ENCRYPTION_KEY/);
  });

  it("throws a clear error when ENCRYPTION_KEY does not decode to exactly 32 bytes", async () => {
    process.env.ENCRYPTION_KEY = Buffer.from("too-short").toString("base64");
    const { encrypt } = await import("../secret-box");
    expect(() => encrypt("x")).toThrow(/32 bytes/);
  });

  it("does NOT silently fall back to a default key when ENCRYPTION_KEY is wrong — same plaintext under two different valid keys yields non-decryptable-cross ciphertext", async () => {
    const { encrypt } = await import("../secret-box");
    process.env.ENCRYPTION_KEY = REAL_KEY;
    const packed = encrypt("cross-key-check");

    process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");
    const { decrypt } = await import("../secret-box");
    expect(() => decrypt(packed)).toThrow();
  });
});
