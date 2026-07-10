import { prisma } from "@/lib/db";

// Logic authorize() cho Credentials provider "dev-login" — tách riêng khỏi
// `src/lib/auth/index.ts` để unit test được trực tiếp (import module này
// KHÔNG kéo theo `next-auth`, vốn cần môi trường Next.js/edge runtime và
// không import được thẳng trong Vitest/jsdom do phụ thuộc `next/server`).
// Xem `src/lib/auth/__tests__/dev-login.test.ts`.
export async function authorizeDevLogin(
  credentials: Partial<Record<"email" | "name", unknown>> | undefined
) {
  const email = (credentials?.email as string | undefined)?.trim() || "dev@qe-learner.local";
  const name = (credentials?.name as string | undefined)?.trim() || "Dev User";

  const existing = await prisma.user.findUnique({
    where: { email },
    include: { accounts: true },
  });

  // HARDENING (account-takeover fix, xem docs/lessons/LESSONS-LEARNED.md
  // [2026-07-04] "ENABLE_DEV_LOGIN mặc định '1' ... = cửa hậu chiếm tài khoản"):
  // nếu email này đã thuộc 1 user có ít nhất 1 OAuth Account liên kết
  // (Google/GitHub thật), TỪ CHỐI dev-login — không cho "kế thừa" tài khoản
  // thật đó (XP/progress). Dev-login chỉ được tạo/tái dùng tài khoản
  // throwaway chưa từng liên kết OAuth.
  if (existing && existing.accounts.length > 0) {
    return null;
  }

  const user = existing ?? (await prisma.user.create({ data: { email, name } }));

  return { id: user.id, email: user.email, name: user.name };
}
