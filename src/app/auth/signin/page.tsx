import { isDevLoginEnabled } from "@/lib/auth";

import { SignInClient } from "./signin-client";

// Trang đăng nhập. Dev login (Credentials) chỉ hiện khi được bật (§8 DESIGN.md).
export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-2xl font-semibold">Đăng nhập QE-Learner</h1>
      <SignInClient devLoginEnabled={isDevLoginEnabled} />
    </main>
  );
}
