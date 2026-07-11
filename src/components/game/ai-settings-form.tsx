"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const INPUT_CLASSNAME =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export type AiKeyProviderChoice = "claude" | "gemini" | "openai";

export interface AiSettingsFormProps {
  initialConfigured: boolean;
  initialProvider: AiKeyProviderChoice | null;
  initialUsage: { hasByok: boolean; usedCount: number; quota: number };
}

const PROVIDER_LABELS: Record<AiKeyProviderChoice, string> = {
  claude: "Claude (Anthropic)",
  gemini: "Gemini (Google)",
  openai: "OpenAI",
};

/**
 * "AI của bạn" (docs/DESIGN.md §26.7) — BYOK key form + shared-key quota
 * display + mã gia hạn redeem. Mirrors `TrackPicker`'s pattern for this
 * codebase (plain `useState` + `fetch`, no TanStack Query mutation needed
 * for a form this small) — mutations use `router.refresh()` afterwards to
 * re-pull the server-rendered `configured`/`usage` props from `/settings`
 * (a Server Component), same idea as other pages here reading Prisma
 * directly rather than round-tripping through their own API route.
 */
export function AiSettingsForm({ initialConfigured, initialProvider, initialUsage }: AiSettingsFormProps) {
  const router = useRouter();
  const [provider, setProvider] = useState<AiKeyProviderChoice>(initialProvider ?? "claude");
  const [apiKey, setApiKey] = useState("");
  const [savePending, setSavePending] = useState(false);
  const [clearPending, setClearPending] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [redeemCode, setRedeemCode] = useState("");
  const [redeemPending, setRedeemPending] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [redeemMessage, setRedeemMessage] = useState<string | null>(null);

  async function save() {
    setSavePending(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const response = await fetch("/api/settings/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey }),
      });
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }
      setApiKey("");
      setSaveMessage("Đã lưu API key riêng. Từ giờ mọi lượt dùng AI của bạn không giới hạn.");
      router.refresh();
    } catch {
      setSaveError("Không lưu được API key. Vui lòng thử lại.");
    } finally {
      setSavePending(false);
    }
  }

  async function clear() {
    setClearPending(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const response = await fetch("/api/settings/ai-key", { method: "DELETE" });
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }
      setSaveMessage("Đã xoá API key riêng. Bạn sẽ dùng lại key chung (có giới hạn lượt).");
      router.refresh();
    } catch {
      setSaveError("Không xoá được API key. Vui lòng thử lại.");
    } finally {
      setClearPending(false);
    }
  }

  async function redeem() {
    setRedeemPending(true);
    setRedeemError(null);
    setRedeemMessage(null);
    try {
      const response = await fetch("/api/ai-usage/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: redeemCode.trim() }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages: Record<string, string> = {
          CODE_NOT_FOUND: "Mã không tồn tại.",
          CODE_ALREADY_REDEEMED: "Mã đã được dùng.",
          CODE_EXPIRED: "Mã đã hết hạn.",
        };
        throw new Error(messages[body.error] ?? "Không dùng được mã này. Vui lòng thử lại.");
      }
      setRedeemCode("");
      setRedeemMessage(`Đã cộng thêm ${body.grantsCalls} lượt dùng AI chung.`);
      router.refresh();
    } catch (err) {
      setRedeemError(err instanceof Error ? err.message : "Không dùng được mã này.");
    } finally {
      setRedeemPending(false);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="font-heading text-lg font-semibold">AI của bạn</h2>
        <p className="text-sm text-muted-foreground">
          Mặc định mọi người dùng chung 1 key AI của admin, có giới hạn số lượt. Nhập API key riêng để dùng không giới
          hạn (tự chịu chi phí), hoặc dùng mã gia hạn để có thêm lượt dùng key chung.
        </p>
      </div>

      {!initialUsage.hasByok ? (
        <p className="text-sm" data-testid="ai-usage-display">
          Đã dùng <strong>{initialUsage.usedCount}</strong>/<strong>{initialUsage.quota}</strong> lượt AI chung.
        </p>
      ) : (
        <p className="text-sm text-emerald-600 dark:text-emerald-400">
          Bạn đang dùng API key riêng — không giới hạn lượt.
        </p>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">Trạng thái:</span>
          {initialConfigured ? (
            <span className="text-sm text-emerald-600 dark:text-emerald-400" data-testid="ai-key-status">
              Đã cấu hình ({initialProvider ? PROVIDER_LABELS[initialProvider] : "?"})
            </span>
          ) : (
            <span className="text-sm text-muted-foreground" data-testid="ai-key-status">
              Chưa cấu hình — đang dùng key chung
            </span>
          )}
        </div>

        <label className="flex flex-col gap-1 text-sm">
          Provider
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as AiKeyProviderChoice)}
            className="w-full max-w-xs rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {Object.entries(PROVIDER_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          API key riêng
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={initialConfigured ? "Nhập key mới để thay thế" : "sk-..."}
            className={cn(INPUT_CLASSNAME, "max-w-xs")}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={!apiKey || savePending} onClick={save}>
            {savePending ? "Đang lưu…" : "Lưu"}
          </Button>
          <Button type="button" size="sm" variant="secondary" disabled={!initialConfigured || clearPending} onClick={clear}>
            {clearPending ? "Đang xoá…" : "Xoá, dùng lại key chung"}
          </Button>
        </div>

        {saveError ? (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        ) : null}
        {saveMessage ? (
          <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
            {saveMessage}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <label className="flex flex-col gap-1 text-sm">
          Mã gia hạn
          <div className="flex max-w-xs gap-2">
            <input
              value={redeemCode}
              onChange={(e) => setRedeemCode(e.target.value)}
              placeholder="Nhập mã"
              className={INPUT_CLASSNAME}
            />
            <Button type="button" size="sm" disabled={!redeemCode.trim() || redeemPending} onClick={redeem}>
              {redeemPending ? "Đang dùng…" : "Dùng mã"}
            </Button>
          </div>
        </label>
        {redeemError ? (
          <p role="alert" className="text-sm text-destructive">
            {redeemError}
          </p>
        ) : null}
        {redeemMessage ? (
          <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
            {redeemMessage}
          </p>
        ) : null}
      </div>
    </section>
  );
}
