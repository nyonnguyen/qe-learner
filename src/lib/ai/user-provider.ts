import { prisma } from "@/lib/db";
import { decrypt } from "@/lib/crypto/secret-box";
import { getAiProvider, ClaudeProvider, GeminiProvider, OpenAiProvider } from "./index";
import type { AiProvider } from "./types";

// AI Key & Quota Management (docs/DESIGN.md §26.6) — the ONLY place either of
// the two real-AI-call sites (`POST /api/grade/rubric-ai`,
// `POST /api/roleplay/chat`) should get an `AiProvider` from, instead of
// calling `getAiProvider()` directly. Two paths:
//
// 1. BYOK: `User.aiKeyEncrypted` set -> decrypt, build the matching provider
//    class with the user's own key -> `usedSharedKey: false`. Quota is never
//    touched on this path (the user pays for their own key).
// 2. Shared key: no BYOK -> lazy-create/read `AiUsage` for this user. Over
//    quota -> throw `AiQuotaExceededError` (caller returns 403, does NOT call
//    the AI). Under quota -> return `getAiProvider()` unchanged (the shared
//    env-configured key) with `usedSharedKey: true` — the CALLER is
//    responsible for incrementing usage (`incrementAiUsage`) AFTER the AI
//    call actually succeeds, never before and never on a fallback/error path.

export class AiQuotaExceededError extends Error {
  constructor() {
    super("AI_QUOTA_EXCEEDED");
    this.name = "AiQuotaExceededError";
  }
}

export interface ResolvedAiProvider {
  provider: AiProvider;
  usedSharedKey: boolean;
}

export async function resolveAiProviderForUser(userId: string): Promise<ResolvedAiProvider> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { aiKeyEncrypted: true, aiKeyProvider: true },
  });

  if (user?.aiKeyEncrypted && user.aiKeyProvider) {
    const apiKey = decrypt(user.aiKeyEncrypted);
    return { provider: buildByokProvider(user.aiKeyProvider, apiKey), usedSharedKey: false };
  }

  const defaultQuota = Number(process.env.AI_SHARED_QUOTA_DEFAULT ?? 20);
  // Lazy-create (docs/DESIGN.md §26.3): if a row already exists, `update: {}`
  // is a no-op and we just read the current usedCount/quota back.
  const usage = await prisma.aiUsage.upsert({
    where: { userId },
    update: {},
    create: { userId, usedCount: 0, quota: defaultQuota },
  });

  if (usage.usedCount >= usage.quota) {
    throw new AiQuotaExceededError();
  }

  return { provider: getAiProvider(), usedSharedKey: true };
}

/** Call AFTER a shared-key AI call actually succeeds (never on BYOK, never
 * on a NullProvider/fallback/error path — see call sites for the exact
 * success check for each). Not wrapped in a lock/transaction: a mild race
 * here can only under/over-count a rate-limit by a small margin, not corrupt
 * data or bypass a real security gate (unlike the XP race in
 * docs/lessons/LESSONS-LEARNED.md) — Postgres's `increment` is still atomic
 * for the write itself. */
export async function incrementAiUsage(userId: string): Promise<void> {
  await prisma.aiUsage.update({
    where: { userId },
    data: { usedCount: { increment: 1 } },
  });
}

function buildByokProvider(providerName: string, apiKey: string): AiProvider {
  switch (providerName) {
    case "claude":
      return new ClaudeProvider({ apiKey, model: process.env.ANTHROPIC_MODEL });
    case "gemini":
      return new GeminiProvider({ apiKey, model: process.env.GEMINI_MODEL });
    case "openai":
      return new OpenAiProvider({ apiKey, model: process.env.OPENAI_MODEL });
    default:
      throw new Error(`resolveAiProviderForUser: unknown aiKeyProvider "${providerName}"`);
  }
}
