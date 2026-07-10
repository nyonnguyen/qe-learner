import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getAiProvider } from "../index";

const ENV_KEYS = ["AI_PROVIDER", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY"] as const;
let originalEnv: Record<string, string | undefined>;

beforeEach(() => {
  originalEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  for (const k of ENV_KEYS) delete process.env[k];
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (originalEnv[k] === undefined) delete process.env[k];
    else process.env[k] = originalEnv[k];
  }
});

describe("getAiProvider", () => {
  it("returns NullProvider when no AI_PROVIDER/key is configured at all (app must run for free)", () => {
    expect(getAiProvider().id).toBe("null");
  });

  it("returns NullProvider when AI_PROVIDER=claude but ANTHROPIC_API_KEY is missing", () => {
    process.env.AI_PROVIDER = "claude";
    expect(getAiProvider().id).toBe("null");
  });

  it("returns ClaudeProvider when AI_PROVIDER=claude (default) and ANTHROPIC_API_KEY is set", () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    expect(getAiProvider().id).toBe("claude");
  });

  it("returns GeminiProvider when AI_PROVIDER=gemini and GEMINI_API_KEY is set", () => {
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-key";
    expect(getAiProvider().id).toBe("gemini");
  });

  it("returns OpenAiProvider when AI_PROVIDER=openai and OPENAI_API_KEY is set", () => {
    process.env.AI_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "test-key";
    expect(getAiProvider().id).toBe("openai");
  });

  it("falls back to NullProvider for an unknown AI_PROVIDER value instead of throwing", () => {
    process.env.AI_PROVIDER = "not-a-real-provider";
    expect(getAiProvider().id).toBe("null");
  });
});
