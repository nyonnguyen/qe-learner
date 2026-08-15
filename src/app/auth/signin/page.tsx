import { isDevLoginEnabled } from "@/lib/auth";

import { SignInClient } from "./signin-client";

// Trang đăng nhập. Dev login (Credentials) chỉ hiện khi được bật (§8 DESIGN.md).
export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="flex items-center gap-2 font-mono text-base font-semibold text-ink">
          <span className="size-2 rounded-full bg-signal shadow-[0_0_10px_2px_rgba(34,211,238,0.6)]" aria-hidden />
          qe-learner
        </span>
        <p className="silkscreen">Xác thực</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">Đăng nhập QE-Learner</h1>
      </div>
      <div className="panel w-full max-w-xs p-5">
        <SignInClient devLoginEnabled={isDevLoginEnabled} />
      </div>
    </main>
  );
}
