import { describe, expect, it, vi } from "vitest";

import { GeminiProvider } from "../gemini";

describe("GeminiProvider", () => {
  it("has id 'gemini'", () => {
    const provider = new GeminiProvider({ apiKey: "test", model_: { generateContent: vi.fn() } });
    expect(provider.id).toBe("gemini");
  });

  it("folds the system prompt into the first user turn and maps assistant->model roles", async () => {
    const generateContent = vi.fn().mockResolvedValue({ response: { text: () => "Hello from Gemini" } });
    const provider = new GeminiProvider({ apiKey: "test", model_: { generateContent } });

    const result = await provider.completeText({
      system: "Be helpful",
      messages: [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello!" },
        { role: "user", content: "How are you?" },
      ],
    });

    expect(result).toBe("Hello from Gemini");
    expect(generateContent).toHaveBeenCalledWith({
      contents: [
        { role: "user", parts: [{ text: "Be helpful\n\nHi" }] },
        { role: "model", parts: [{ text: "Hello!" }] },
        { role: "user", parts: [{ text: "How are you?" }] },
      ],
    });
  });
});
