// AI abstraction layer (docs/DESIGN.md §7/§20) — every LLM call in the app
// goes through `AiProvider`, never a provider SDK directly outside
// `src/lib/ai/providers/*`. Intentionally minimal (plain text in, plain text
// out) — structured/JSON output is a layered concern (`completeJson`, see
// `./complete-json.ts`), not part of the provider interface itself.
export interface AiMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiCompleteRequest {
  /** System prompt / persona instructions (docs/DESIGN.md §20 AI Mentor). */
  system?: string;
  messages: AiMessage[];
}

export interface AiProvider {
  readonly id: "claude" | "gemini" | "openai" | "null";
  completeText(request: AiCompleteRequest): Promise<string>;
}
