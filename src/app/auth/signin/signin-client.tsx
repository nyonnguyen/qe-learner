"use client";

import { signIn } from "next-auth/react";

import { Button } from "@/components/ui/button";

export function SignInClient({ devLoginEnabled }: { devLoginEnabled: boolean }) {
  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      <Button onClick={() => signIn("google", { callbackUrl: "/map" })}>
        Đăng nhập với Google
      </Button>
      <Button onClick={() => signIn("github", { callbackUrl: "/map" })}>
        Đăng nhập với GitHub
      </Button>
      {devLoginEnabled ? (
        <Button
          variant="outline"
          onClick={() => signIn("dev-login", { callbackUrl: "/map" })}
        >
          Dev login (không cần OAuth)
        </Button>
      ) : null}
    </div>
  );
}
