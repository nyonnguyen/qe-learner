import { prisma } from "@/lib/db";

// Shared read-only view of a user's AI key/quota status (docs/DESIGN.md
// §26.5 `GET /api/ai-usage/state`) — used by that route AND the `/settings`
// server component directly (same pattern as e.g. `/profile` reading Prisma
// directly rather than round-tripping through its own API route).
export interface AiUsageState {
  hasByok: boolean;
  usedCount: number;
  quota: number;
}

export async function getAiUsageStateForUser(userId: string): Promise<AiUsageState> {
  const [user, usage] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { aiKeyEncrypted: true } }),
    prisma.aiUsage.findUnique({ where: { userId } }),
  ]);

  return {
    hasByok: Boolean(user?.aiKeyEncrypted),
    usedCount: usage?.usedCount ?? 0,
    quota: usage?.quota ?? 0,
  };
}
