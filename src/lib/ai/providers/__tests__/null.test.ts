import { describe, expect, it } from "vitest";

import { NullProvider } from "../null";

describe("NullProvider", () => {
  it("has id 'null'", () => {
    expect(new NullProvider().id).toBe("null");
  });

  it("always returns a fixed offline marker string, regardless of the request", async () => {
    const provider = new NullProvider();
    const result = await provider.completeText({ system: "anything", messages: [{ role: "user", content: "hi" }] });
    expect(result).toContain("AI mentor offline");
  });
});
