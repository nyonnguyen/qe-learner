import { z } from "zod";

import { completeJson } from "@/lib/ai";
import type { AiProvider } from "@/lib/ai";
import type { GradeResult } from "./types";

const RubricAiResponseSchema = z.object({
  score: z.number().min(0).max(100),
  feedback: z.string().min(1),
});

export interface RubricAiInput {
  /** The activity's own instructions (`activity.prompt`). */
  prompt: string;
  /** Field labels in submission order (`template`/`requiredFields`). */
  fields: string[];
  /** The learner's submitted values, same order/length as `fields`. */
  values: string[];
  /** From `activity.grading` when `mode === "rubric-ai"` — optional, falls
   * back to a generic "đánh giá tổng thể" instruction if not authored. */
  rubric?: { criterion: string; weight: number }[];
  passingScore: number;
}

/**
 * Real rubric-AI grader (docs/DESIGN.md §21, wiring updated §26.6) for
 * `testcase-writer`/`bug-report`/`prompt-writer` — SERVER-ONLY. Takes an
 * already-resolved `AiProvider` instead of calling `getAiProvider()` itself,
 * so the caller (`POST /api/grade/rubric-ai`) can inject the per-user
 * provider from `resolveAiProviderForUser()` (BYOK or shared-key-under-quota)
 * — this function has no idea which key/quota story produced `provider`.
 * Falls back to `structuralFallback()` in two cases: (1) `provider.id ===
 * "null"` (no API key configured at all — app must still work for free),
 * (2) the AI call/JSON-parse fails even after `completeJson`'s one retry —
 * a flaky AI call must never block a learner from completing a module, but
 * the fallback IS visibly noted in `feedback.gradingNote` rather than
 * silently pretending it was a real AI grade (the caller uses this note to
 * decide whether a shared-key call actually "counted" against quota).
 */
export async function gradeWithRubricAi(
  input: RubricAiInput,
  provider: AiProvider,
  structuralFallback: () => GradeResult
): Promise<GradeResult> {
  if (provider.id === "null") {
    const fallback = structuralFallback();
    return { ...fallback, feedback: mergeFeedback(fallback.feedback, { gradingNote: "no-ai-provider-configured" }) };
  }

  const rubricText = input.rubric?.length
    ? input.rubric.map((r) => `- ${r.criterion} (trọng số ${r.weight})`).join("\n")
    : "- Đánh giá tổng thể mức độ đầy đủ, chính xác và rõ ràng của bài làm.";
  const fieldsText = input.fields.map((label, i) => `${label}: ${input.values[i]?.trim() || "(để trống)"}`).join("\n");

  try {
    const result = await completeJson(
      provider,
      {
        system:
          "Bạn là một QE Lead giàu kinh nghiệm, đang chấm bài thực hành của học viên mới vào nghề kiểm thử phần mềm (ISTQB Foundation Level). Chấm nghiêm túc nhưng công bằng, phản hồi bằng tiếng Việt, ngắn gọn, mang tính xây dựng.",
        messages: [
          {
            role: "user",
            content: `Đề bài: ${input.prompt}\n\nTiêu chí chấm:\n${rubricText}\n\nBài làm của học viên:\n${fieldsText}\n\nChấm điểm từ 0 đến 100 và viết 1-2 câu phản hồi.`,
          },
        ],
      },
      RubricAiResponseSchema
    );

    return {
      score: result.score,
      passed: result.score >= input.passingScore,
      feedback: { aiFeedback: result.feedback, gradingNote: "rubric-ai" },
    };
  } catch (err) {
    const fallback = structuralFallback();
    return {
      ...fallback,
      feedback: mergeFeedback(fallback.feedback, {
        gradingNote: "rubric-ai-call-failed-fell-back-to-structural",
        error: err instanceof Error ? err.message : String(err),
      }),
    };
  }
}

function mergeFeedback(base: unknown, extra: Record<string, unknown>): Record<string, unknown> {
  return { ...(typeof base === "object" && base !== null ? base : {}), ...extra };
}
