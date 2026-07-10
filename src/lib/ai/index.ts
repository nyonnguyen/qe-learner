import { ClaudeProvider } from "./providers/claude";
import { GeminiProvider } from "./providers/gemini";
import { OpenAiProvider } from "./providers/openai";
import { NullProvider } from "./providers/null";
import type { AiProvider } from "./types";

export type { AiMessage, AiCompleteRequest, AiProvider } from "./types";
export { NullProvider } from "./providers/null";
export { ClaudeProvider } from "./providers/claude";
export { GeminiProvider } from "./providers/gemini";
export { OpenAiProvider } from "./providers/openai";
export { completeJson } from "./complete-json";

/**
 * Provider selection (docs/DESIGN.md §7) — `AI_PROVIDER` env picks which
 * provider to try (default "claude"); falls back to `NullProvider` if that
 * provider's API key isn't set. The app must always be able to run for free
 * with zero AI keys configured — this function is the one place that
 * guarantee is enforced, so every caller can treat `getAiProvider()` as
 * always returning something usable instead of null/throwing.
 */
export function getAiProvider(): AiProvider {
  const selected = (process.env.AI_PROVIDER ?? "claude").toLowerCase();

  if (selected === "claude" && process.env.ANTHROPIC_API_KEY) {
    return new ClaudeProvider({ apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.ANTHROPIC_MODEL });
  }
  if (selected === "gemini" && process.env.GEMINI_API_KEY) {
    return new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL });
  }
  if (selected === "openai" && process.env.OPENAI_API_KEY) {
    return new OpenAiProvider({ apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL });
  }

  return new NullProvider();
}
