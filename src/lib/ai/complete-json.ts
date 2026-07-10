import type { z } from "zod";

import type { AiCompleteRequest, AiProvider } from "./types";

/**
 * Structured-output helper layered on top of `AiProvider.completeText`
 * (docs/DESIGN.md §7 — "validate output bằng Zod"). Deliberately NOT part of
 * the `AiProvider` interface itself: providers only need to know how to
 * produce text, structured parsing/validation/retry is a cross-cutting
 * concern the same for every provider.
 *
 * Retries once (re-prompting with the validation error) if the model's first
 * reply isn't valid JSON matching `schema` — real models occasionally wrap
 * JSON in prose/markdown fences despite instructions. Throws if the retry
 * also fails; callers (rubric grading, etc.) must have their own rule-based
 * fallback for that case (see docs/DESIGN.md §21 — never let a flaky AI call
 * silently produce a wrong grade).
 */
export async function completeJson<T>(provider: AiProvider, request: AiCompleteRequest, schema: z.ZodType<T>): Promise<T> {
  const jsonInstruction =
    "\n\nTrả lời DUY NHẤT bằng 1 object JSON hợp lệ khớp đúng cấu trúc yêu cầu — không thêm giải thích, không bọc trong markdown code fence.";

  const firstAttempt = await provider.completeText({
    ...request,
    system: `${request.system ?? ""}${jsonInstruction}`,
  });
  const firstParsed = tryParse(firstAttempt, schema);
  if (firstParsed.success) return firstParsed.data;

  const retryAttempt = await provider.completeText({
    ...request,
    system: `${request.system ?? ""}${jsonInstruction}`,
    messages: [
      ...request.messages,
      { role: "assistant", content: firstAttempt },
      {
        role: "user",
        content: `Kết quả trên không phải JSON hợp lệ (lỗi: ${firstParsed.error}). Trả lời lại DUY NHẤT bằng 1 object JSON hợp lệ.`,
      },
    ],
  });
  const retryParsed = tryParse(retryAttempt, schema);
  if (retryParsed.success) return retryParsed.data;

  throw new Error(`completeJson: model did not return valid JSON after retry: ${retryParsed.error}`);
}

function tryParse<T>(text: string, schema: z.ZodType<T>): { success: true; data: T } | { success: false; error: string } {
  const jsonText = extractJson(text);
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch (err) {
    return { success: false, error: `invalid JSON: ${err instanceof Error ? err.message : String(err)}` };
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    return { success: false, error: `schema mismatch: ${JSON.stringify(result.error.issues)}` };
  }
  return { success: true, data: result.data };
}

/** Strips a leading/trailing markdown code fence (```json ... ```) if
 * present — models frequently add one despite instructions not to. */
function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  return fenced ? fenced[1] : text.trim();
}
