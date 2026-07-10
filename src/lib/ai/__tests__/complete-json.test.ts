import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { completeJson } from "../complete-json";
import type { AiProvider } from "../types";

const schema = z.object({ score: z.number(), feedback: z.string() });

function makeProvider(completeText: (req: unknown) => Promise<string>): AiProvider {
  return { id: "claude", completeText: completeText as AiProvider["completeText"] };
}

describe("completeJson", () => {
  it("parses a valid JSON response on the first attempt", async () => {
    const provider = makeProvider(async () => JSON.stringify({ score: 90, feedback: "Good job" }));
    const result = await completeJson(provider, { messages: [{ role: "user", content: "grade this" }] }, schema);
    expect(result).toEqual({ score: 90, feedback: "Good job" });
  });

  it("strips a markdown code fence around the JSON", async () => {
    const provider = makeProvider(async () => '```json\n{"score": 80, "feedback": "OK"}\n```');
    const result = await completeJson(provider, { messages: [{ role: "user", content: "grade this" }] }, schema);
    expect(result).toEqual({ score: 80, feedback: "OK" });
  });

  it("retries once with the validation error when the first response is invalid, then succeeds", async () => {
    const completeText = vi
      .fn()
      .mockResolvedValueOnce("not json at all")
      .mockResolvedValueOnce(JSON.stringify({ score: 70, feedback: "Retried OK" }));
    const provider = makeProvider(completeText);

    const result = await completeJson(provider, { messages: [{ role: "user", content: "grade this" }] }, schema);

    expect(result).toEqual({ score: 70, feedback: "Retried OK" });
    expect(completeText).toHaveBeenCalledTimes(2);
  });

  it("throws if the retry also fails, instead of returning a wrong/partial grade", async () => {
    const completeText = vi.fn().mockResolvedValue("still not json");
    const provider = makeProvider(completeText);

    await expect(
      completeJson(provider, { messages: [{ role: "user", content: "grade this" }] }, schema)
    ).rejects.toThrow(/did not return valid JSON/);
    expect(completeText).toHaveBeenCalledTimes(2);
  });

  it("rejects JSON that doesn't match the schema (schema mismatch counts as invalid)", async () => {
    const completeText = vi
      .fn()
      .mockResolvedValueOnce(JSON.stringify({ wrongField: 1 }))
      .mockResolvedValueOnce(JSON.stringify({ wrongField: 2 }));
    const provider = makeProvider(completeText);

    await expect(
      completeJson(provider, { messages: [{ role: "user", content: "grade this" }] }, schema)
    ).rejects.toThrow(/did not return valid JSON/);
  });
});
