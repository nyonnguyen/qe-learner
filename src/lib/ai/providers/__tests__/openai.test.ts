import { describe, expect, it, vi } from "vitest";

import { OpenAiProvider } from "../openai";

describe("OpenAiProvider", () => {
  it("has id 'openai'", () => {
    const provider = new OpenAiProvider({
      apiKey: "test",
      client: { chat: { completions: { create: vi.fn() } } as never },
    });
    expect(provider.id).toBe("openai");
  });

  it("prepends the system message and extracts the first choice's content", async () => {
    const create = vi.fn().mockResolvedValue({ choices: [{ message: { content: "Hello from GPT" } }] });
    const provider = new OpenAiProvider({
      apiKey: "test",
      model: "gpt-test",
      client: { chat: { completions: { create } } as never },
    });

    const result = await provider.completeText({ system: "Be helpful", messages: [{ role: "user", content: "Hi" }] });

    expect(result).toBe("Hello from GPT");
    expect(create).toHaveBeenCalledWith({
      model: "gpt-test",
      messages: [
        { role: "system", content: "Be helpful" },
        { role: "user", content: "Hi" },
      ],
    });
  });

  it("throws a clear error when the response has no message content", async () => {
    const create = vi.fn().mockResolvedValue({ choices: [{ message: {} }] });
    const provider = new OpenAiProvider({ apiKey: "test", client: { chat: { completions: { create } } as never } });

    await expect(provider.completeText({ messages: [{ role: "user", content: "Hi" }] })).rejects.toThrow(
      /no message content/
    );
  });
});
