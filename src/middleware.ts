import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";

// Bảo vệ nhóm route (game): map, planet/[slug], module/[id], settings,
// profile, checkpoint/[checkpointId] — cùng với onboarding (top-level route,
// xem src/app/onboarding/page.tsx). Xem docs/DESIGN.md §8, §15, §19.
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
  ],
};
