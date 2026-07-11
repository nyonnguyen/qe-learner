import crypto from "node:crypto";

// AES-256-GCM "secret box" (docs/DESIGN.md §26.4) — the only allowed way to
// persist a user's BYOK AI API key at rest (`User.aiKeyEncrypted`). Never
// invent a fallback default key: a missing/malformed `ENCRYPTION_KEY` must
// throw loudly at call time, not silently encrypt with something guessable.
//
// Packed format: `base64(iv):base64(authTag):base64(ciphertext)`.

const ALGORITHM = "aes-256-gcm";
// 12 bytes (96 bits) is the NIST/Node-recommended IV length for GCM — using
// the default IV length keeps the auth tag's security guarantees intact.
const IV_LENGTH_BYTES = 12;
const KEY_LENGTH_BYTES = 32;

function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) {
    throw new Error(
      "secret-box: ENCRYPTION_KEY env var is not set. Required to encrypt/decrypt BYOK AI keys " +
        '(docs/DESIGN.md §26.4). Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64\'))"'
    );
  }
  let key: Buffer;
  try {
    key = Buffer.from(raw, "base64");
  } catch {
    throw new Error("secret-box: ENCRYPTION_KEY is not valid base64.");
  }
  if (key.length !== KEY_LENGTH_BYTES) {
    throw new Error(
      `secret-box: ENCRYPTION_KEY must decode to exactly ${KEY_LENGTH_BYTES} bytes (got ${key.length}). ` +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64\'))"'
    );
  }
  return key;
}

/** Encrypts `plaintext`, returning the packed ciphertext string to persist. */
export function encrypt(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [iv.toString("base64"), authTag.toString("base64"), ciphertext.toString("base64")].join(":");
}

/**
 * Decrypts a string produced by `encrypt()`. Throws if `packed` is malformed
 * OR if the ciphertext/auth tag was tampered with (GCM's authentication tag
 * check fails) — callers must not swallow this error into "empty string" or
 * any other silent fallback, a BYOK key that fails to decrypt is a real
 * integrity problem, not a "not configured" state.
 */
export function decrypt(packed: string): string {
  const key = getKey();
  const parts = packed.split(":");
  if (parts.length !== 3) {
    throw new Error("secret-box: malformed packed ciphertext (expected 3 ':'-separated base64 segments).");
  }
  const [ivB64, authTagB64, ciphertextB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");
  const ciphertext = Buffer.from(ciphertextB64, "base64");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}
