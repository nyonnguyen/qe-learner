import OpenAI from "openai";

import type { AiCompleteRequest, AiProvider } from "../types";

const DEFAULT_MODEL = "gpt-5";

export interface OpenAiProviderOptions {
  apiKey: string;
  model?: string;
  /** Injectable for tests — avoids hitting the real OpenAI API. */
  client?: Pick<OpenAI, "chat">;
}

/** OpenAI provider (docs/DESIGN.md §7). Model is config (`OPENAI_MODEL` env). */
export class OpenAiProvider implements AiProvider {
  readonly id = "openai" as const;
  private readonly client: Pick<OpenAI, "chat">;
  private readonly model: string;

  constructor(options: OpenAiProviderOptions) {
    this.client = options.client ?? new OpenAI({ apiKey: options.apiKey });
    this.model = options.model ?? DEFAULT_MODEL;
  }

  async completeText(request: AiCompleteRequest): Promise<string> {
    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      ...(request.system ? [{ role: "system" as const, content: request.system }] : []),
      ...request.messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    const response = await this.client.chat.completions.create({ model: this.model, messages });
    const text = response.choices[0]?.message?.content;
    if (!text) {
      throw new Error("OpenAiProvider: response had no message content");
    }
    return text;
  }
}
