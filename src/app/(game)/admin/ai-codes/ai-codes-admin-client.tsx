"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const INPUT_CLASSNAME =
  "w-full max-w-40 rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export interface AiExtensionCodeRow {
  code: string;
  grantsCalls: number;
  createdAt: string;
  expiresAt: string;
  redeemedByUserId: string | null;
  redeemedAt: string | null;
}

export interface AiCodesAdminClientProps {
  initialCodes: AiExtensionCodeRow[];
}

/**
 * Admin form + table (docs/DESIGN.md §26.7) for creating/reviewing mã gia
 * hạn. The freshly-generated plaintext code is shown ONCE, prominently,
 * right after creation — it is never retrievable again afterwards (the API
 * never returns it in `GET /api/admin/ai-codes` listings).
 */
export function AiCodesAdminClient({ initialCodes }: AiCodesAdminClientProps) {
  const router = useRouter();
  const [codes, setCodes] = useState(initialCodes);
  const [grantsCalls, setGrantsCalls] = useState("20");
  const [expiresInDays, setExpiresInDays] = useState("30");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  async function generate() {
    setPending(true);
    setError(null);
    setGeneratedCode(null);
    try {
      const response = await fetch("/api/admin/ai-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grantsCalls: Number(grantsCalls), expiresInDays: Number(expiresInDays) }),
      });
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }
      const created = (await response.json()) as {
        code: string;
        grantsCalls: number;
        createdAt: string;
        expiresAt: string;
      };
      setGeneratedCode(created.code);
      setCodes((prev) => [
        { ...created, redeemedByUserId: null, redeemedAt: null },
        ...prev,
      ]);
      router.refresh();
    } catch {
      setError("Không tạo được mã. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-heading text-lg font-semibold">Tạo mã mới</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Số lượt (grantsCalls)
            <input
              type="number"
              min={1}
              value={grantsCalls}
              onChange={(e) => setGrantsCalls(e.target.value)}
              className={cn(INPUT_CLASSNAME)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Hạn dùng (ngày)
            <input
              type="number"
              min={1}
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className={cn(INPUT_CLASSNAME)}
            />
          </label>
          <Button type="button" disabled={pending} onClick={generate}>
            {pending ? "Đang tạo…" : "Tạo mã"}
          </Button>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        {generatedCode ? (
          <div
            role="status"
            data-testid="generated-code"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4"
          >
            <p className="text-sm font-medium">Mã mới (chỉ hiển thị 1 lần duy nhất — hãy copy ngay):</p>
            <code className="mt-1 block text-lg font-semibold tracking-wide">{generatedCode}</code>
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">Mã đã tạo ({codes.length})</h2>
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className="p-2">Mã</th>
                <th className="p-2">Lượt</th>
                <th className="p-2">Tạo lúc</th>
                <th className="p-2">Hết hạn</th>
                <th className="p-2">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {codes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-2 text-muted-foreground">
                    Chưa có mã nào.
                  </td>
                </tr>
              ) : (
                codes.map((c) => (
                  <tr key={c.code} className="border-t border-border">
                    <td className="p-2 font-mono">{c.code}</td>
                    <td className="p-2">{c.grantsCalls}</td>
                    <td className="p-2">{new Date(c.createdAt).toLocaleString("vi-VN")}</td>
                    <td className="p-2">{new Date(c.expiresAt).toLocaleString("vi-VN")}</td>
                    <td className="p-2">{c.redeemedByUserId ? "Đã dùng" : "Chưa dùng"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
