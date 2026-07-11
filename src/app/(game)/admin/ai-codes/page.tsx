import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";
import { AiCodesAdminClient, type AiExtensionCodeRow } from "./ai-codes-admin-client";

// /admin/ai-codes (docs/DESIGN.md §26.7) — quản lý mã gia hạn lượt AI chung.
// Cùng pattern bảo vệ session như /checkpoint, /profile, /settings:
// middleware.ts (matcher "/admin/:path*") đã đảm bảo ĐÃ ĐĂNG NHẬP; quyền admin
// (ADMIN_EMAILS) được kiểm tra ngay trong page component này — không phải
// route/middleware — else "Không có quyền truy cập" (không redirect, để user
// hiểu rõ vì sao, giống cách /settings/​profile tự render fallback khi thiếu
// session thay vì redirect ngầm).
export default async function AiCodesAdminPage() {
  const session = await auth();
  if (!session?.user?.id) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-muted-foreground">Bạn cần đăng nhập để xem trang này.</p>
      </div>
    );
  }
  if (!isAdminEmail(session.user.email)) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-muted-foreground">Không có quyền truy cập.</p>
      </div>
    );
  }

  const codes = await prisma.aiExtensionCode.findMany({ orderBy: { createdAt: "desc" } });
  const initialCodes: AiExtensionCodeRow[] = codes.map((c) => ({
    code: c.code,
    grantsCalls: c.grantsCalls,
    createdAt: c.createdAt.toISOString(),
    expiresAt: c.expiresAt.toISOString(),
    redeemedByUserId: c.redeemedByUserId,
    redeemedAt: c.redeemedAt ? c.redeemedAt.toISOString() : null,
  }));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header>
        <h1 className="font-heading text-2xl font-semibold">Mã gia hạn AI</h1>
        <p className="text-muted-foreground">
          Tạo mã gia hạn để học viên tự cộng thêm lượt dùng AI chung khi hết quota mặc định.
        </p>
      </header>
      <AiCodesAdminClient initialCodes={initialCodes} />
    </div>
  );
}
