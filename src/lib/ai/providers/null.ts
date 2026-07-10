import type { AiCompleteRequest, AiProvider } from "../types";

/**
 * NullProvider (docs/DESIGN.md §7) — the fallback used when no AI provider
 * API key is configured. The app MUST always run for free (important for an
 * open-source project) — this is what makes that true.
 *
 * Returns a fixed marker string rather than attempting to fake a real
 * completion. Callers that need STRUCTURED output for a real feature (rubric
 * grading, roleplay chat) must check `provider.id === "null"` themselves and
 * use their own rule-based fallback logic BEFORE calling `completeText` —
 * this provider's output is not meant to be parsed as if it were a real
 * model response.
 */
export class NullProvider implements AiProvider {
  readonly id = "null" as const;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async completeText(request: AiCompleteRequest): Promise<string> {
    return "[AI mentor offline — chưa cấu hình API key cho provider nào. Xem docs/DESIGN.md §7.]";
  }
}
