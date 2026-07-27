import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";

// Bảo vệ nhóm route (game): map, planet/[slug], module/[id], settings,
// profile, checkpoint/[checkpointId], admin/*, dlc/*, help, notifications,
// rooms — cùng với onboarding (top-level route, xem src/app/onboarding/page.tsx).
// Xem docs/DESIGN.md §8, §15, §19, §26.7, §46.5 (DLC), §50.2 (help),
// §59.7 (notifications/rooms/admin dashboard). Middleware
// chỉ đảm bảo ĐÃ ĐĂNG NHẬP — kiểm tra quyền admin (ADMIN_EMAILS) diễn ra
// trong chính page component (`isAdminEmail`), mirror cách các trang khác
// trong group này tự kiểm tra session.
export default auth((req) => {
  if (!req.auth) {
    const signInUrl = new URL("/auth/signin", req.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }
});

export const config = {
  matcher: [
    "/map/:path*",
    "/planet/:path*",
    "/module/:path*",
    "/settings/:path*",
    "/onboarding/:path*",
    "/profile/:path*",
    "/checkpoint/:path*",
    "/admin/:path*",
    "/dlc/:path*",
    "/help/:path*",
    "/notifications/:path*",
    "/rooms/:path*",
  ],
};
