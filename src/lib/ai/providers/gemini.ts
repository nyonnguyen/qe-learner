import { GoogleGenerativeAI } from "@google/generative-ai";

import type { AiCompleteRequest, AiProvider } from "../types";

const DEFAULT_MODEL = "gemini-2.5-flash";

interface GeminiModel {
  generateContent(request: {
    contents: { role: "user" | "model"; parts: { text: string }[] }[];
  }): Promise<{ response: { text(): string } }>;
}

export interface GeminiProviderOptions {
  apiKey: string;
  model?: string;
  /** Injectable for tests — avoids hitting the real Gemini API. */
  model_?: GeminiModel;
}

/** Gemini provider (docs/DESIGN.md §7). Model is config (`GEMINI_MODEL` env). */
export class GeminiProvider implements AiProvider {
  readonly id = "gemini" as const;
  private readonly model: GeminiModel;

  constructor(options: GeminiProviderOptions) {
    if (options.model_) {
      this.model = options.model_;
    } else {
      const client = new GoogleGenerativeAI(options.apiKey);
      this.model = client.getGenerativeModel({ model: options.model ?? DEFAULT_MODEL });
    }
  }

  async completeText(request: AiCompleteRequest): Promise<string> {
    // Gemini has no separate "system" turn in generateContent — fold it into
    // the first user turn instead (documented Gemini pattern for models
    // without systemInstruction support in this SDK's generateContent path).
    const contents = request.messages.map((m, index) => ({
      role: (m.role === "assistant" ? "model" : "user") as "user" | "model",
      parts: [{ text: index === 0 && request.system ? `${request.system}\n\n${m.content}` : m.content }],
    }));

    const result = await this.model.generateContent({ contents });
    return result.response.text();
  }
}
