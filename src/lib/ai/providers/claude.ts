import Anthropic from "@anthropic-ai/sdk";

import type { AiCompleteRequest, AiProvider } from "../types";

const DEFAULT_MODEL = "claude-sonnet-5";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_TOKENS = 2048;

export interface ClaudeProviderOptions {
  apiKey: string;
  model?: string;
  /** Injectable for tests — avoids hitting the real Anthropic API. */
  client?: Pick<Anthropic, "messages">;
}

/** Claude provider (docs/DESIGN.md §7) — default provider per design. Model
 * is config (`ANTHROPIC_MODEL` env), never hard-coded beyond the default. */
export class ClaudeProvider implements AiProvider {
  readonly id = "claude" as const;
  private readonly client: Pick<Anthropic, "messages">;
  private readonly model: string;

  constructor(options: ClaudeProviderOptions) {
    this.client = options.client ?? new Anthropic({ apiKey: options.apiKey, timeout: DEFAULT_TIMEOUT_MS });
    this.model = options.model ?? DEFAULT_MODEL;
  }

  async completeText(request: AiCompleteRequest): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: DEFAULT_MAX_TOKENS,
      system: request.system,
      messages: request.messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const textBlock = response.content.find((block): block is Anthropic.TextBlock => block.type === "text");
    if (!textBlock) {
      throw new Error("ClaudeProvider: response had no text content block");
    }
    return textBlock.text;
  }
}
