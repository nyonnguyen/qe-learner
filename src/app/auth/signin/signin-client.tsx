"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

import { Button } from "@/components/ui/button";

const INPUT_CLASSNAME =
  "w-full rounded-md border border-hairline bg-board-raised px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal";

export function SignInClient({ devLoginEnabled }: { devLoginEnabled: boolean }) {
  const router = useRouter();
  const [devEmail, setDevEmail] = useState("");
  const [devError, setDevError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleDevLogin() {
    setDevError(null);
    setPending(true);
    const result = await signIn("dev-login", { email: devEmail, redirect: false });
    setPending(false);
    if (result?.error) {
      setDevError("Email không đúng — chỉ tài khoản dev/admin mới đăng nhập được.");
      return;
    }
    router.push("/map");
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <Button onClick={() => signIn("google", { callbackUrl: "/map" })}>
        Đăng nhập với Google
      </Button>
      <Button variant="outline" onClick={() => signIn("github", { callbackUrl: "/map" })}>
        Đăng nhập với GitHub
      </Button>
      {devLoginEnabled ? (
        <div className="flex flex-col gap-2 rounded-md border border-dashed border-copper-dim p-3">
          <input
            type="email"
            placeholder="Email dev/admin"
            value={devEmail}
            onChange={(e) => setDevEmail(e.target.value)}
            className={INPUT_CLASSNAME}
          />
          {devError ? (
            <p role="alert" className="text-sm text-destructive">
              {devError}
            </p>
          ) : null}
          <Button variant="outline" disabled={pending || !devEmail} onClick={handleDevLogin}>
            {pending ? "Đang đăng nhập…" : "Dev login (không cần OAuth)"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
