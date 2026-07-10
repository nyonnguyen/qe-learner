import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";

import { prisma } from "@/lib/db";
import { authorizeDevLogin } from "@/lib/auth/dev-login";

// Auth.js v5 (NextAuth). Xem docs/DESIGN.md §8.
//
// Dev login: Credentials provider "dev-login" bật khi NODE_ENV !== 'production'
// hoặc ENABLE_DEV_LOGIN=1 — cho phép contributor chạy thử KHÔNG cần đăng ký OAuth app.
//
// Lưu ý (assumption, xem báo cáo qe-dev): Auth.js yêu cầu session strategy = "jwt"
// khi có Credentials provider (không hỗ trợ "database" strategy cùng lúc). Vì Dev
// login là bắt buộc, toàn app dùng JWT session; PrismaAdapter vẫn dùng để lưu
// User/Account (OAuth account linking), nhưng Session KHÔNG được persist vào DB.
export const isDevLoginEnabled =
  process.env.NODE_ENV !== "production" || process.env.ENABLE_DEV_LOGIN === "1";

// ⚠️ CẢNH BÁO BẢO MẬT (xem docs/lessons/LESSONS-LEARNED.md,
// [2026-07-04] "ENABLE_DEV_LOGIN mặc định '1' ... = cửa hậu chiếm tài khoản"):
// Dev-login KHÔNG kiểm tra mật khẩu — bất kỳ ai gõ đúng email của 1 user thật
// đều có thể "đăng nhập" (xem hardening trong `authorizeDevLogin` bên dưới,
// vốn từ chối nếu email đó đã có OAuth Account liên kết). Việc bật tính năng
// này trong production (dù đã hardening) vẫn là rủi ro — chỉ nên dùng cho
// demo/staging có kiểm soát. Không silently bật — log cảnh báo to, không thể
// bỏ sót trong log khởi động, để ai deploy nhầm `.env` dev cũng biết ngay.
if (isDevLoginEnabled && process.env.NODE_ENV === "production") {
  console.error(
    [
      "",
      "!".repeat(70),
      "! CẢNH BÁO BẢO MẬT: ENABLE_DEV_LOGIN=1 trong NODE_ENV=production.",
      "! Dev-login (Credentials provider, không mật khẩu) đang được PHỤC VỤ.",
      "! Chỉ chấp nhận rủi ro này cho demo/staging có kiểm soát truy cập —",
      "! KHÔNG dùng cho production thật. Xoá ENABLE_DEV_LOGIN khỏi env để tắt.",
      "!".repeat(70),
      "",
    ].join("\n")
  );
}

const providers: NextAuthConfig["providers"] = [];

if (process.env.GOOGLE_ID && process.env.GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_ID,
      clientSecret: process.env.GOOGLE_SECRET,
    })
  );
}

if (process.env.GITHUB_ID && process.env.GITHUB_SECRET) {
  providers.push(
    GitHub({
      clientId: process.env.GITHUB_ID,
      clientSecret: process.env.GITHUB_SECRET,
    })
  );
}

if (isDevLoginEnabled) {
  providers.push(
    Credentials({
      id: "dev-login",
      name: "Dev login",
      credentials: {
        email: { label: "Email", type: "text" },
        name: { label: "Name", type: "text" },
      },
      authorize: authorizeDevLogin,
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  // Bắt buộc "jwt" khi có Credentials provider (giới hạn của Auth.js).
  session: { strategy: "jwt" },
  // Self-hosted (không phải Vercel) sau reverse proxy / port tuỳ ý (vd Docker) —
  // cần trustHost để Auth.js không chặn với lỗi "UntrustedHost".
  // https://authjs.dev/reference/next-auth#trusthost
  trustHost: true,
  providers,
  pages: {
    signIn: "/auth/signin",
  },
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
