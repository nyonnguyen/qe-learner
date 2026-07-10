import { describe, expect, it, vi } from "vitest";

import { ClaudeProvider } from "../claude";

describe("ClaudeProvider", () => {
  it("has id 'claude'", () => {
    const provider = new ClaudeProvider({ apiKey: "test", client: { messages: { create: vi.fn() } as never } });
    expect(provider.id).toBe("claude");
  });

  it("forwards system/messages to the SDK and extracts the text block", async () => {
    const create = vi.fn().mockResolvedValue({
      content: [{ type: "text", text: "Hello from Claude" }],
    });
    const provider = new ClaudeProvider({ apiKey: "test", model: "claude-test-model", client: { messages: { create } as never } });

    const result = await provider.completeText({ system: "Be helpful", messages: [{ role: "user", content: "Hi" }] });

    expect(result).toBe("Hello from Claude");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "claude-test-model",
        system: "Be helpful",
        messages: [{ role: "user", content: "Hi" }],
      })
    );
  });

  it("throws a clear error when the response has no text content block", async () => {
    const create = vi.fn().mockResolvedValue({ content: [{ type: "image" }] });
    const provider = new ClaudeProvider({ apiKey: "test", client: { messages: { create } as never } });

    await expect(provider.completeText({ messages: [{ role: "user", content: "Hi" }] })).rejects.toThrow(
      /no text content block/
    );
  });
});
