"use client";

import { useState } from "react";
import type { z } from "zod";

import type { RoleplayAiActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type RoleplayAiActivityData = z.infer<typeof RoleplayAiActivitySchema>;

export interface RoleplayAiActivityProps {
  activity: RoleplayAiActivityData;
  moduleId: string;
  onSubmit: (answer: unknown) => void;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * `roleplay-ai` — a live chat with an AI "dev" persona (docs/DESIGN.md §22.3).
 * Completion (not chat content) is graded (§22.1) — the "Kết thúc hội thoại"
 * button only appears after >=1 exchange, mirroring `reading`'s "engaging IS
 * passing" philosophy for soft-skill practice.
 */
export function RoleplayAiActivity({ activity, moduleId, onSubmit }: RoleplayAiActivityProps) {
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true);
    setError(null);
    const nextHistory: ChatMessage[] = [...history, { role: "user", content: message }];
    setHistory(nextHistory);
    setDraft("");
    try {
      const response = await fetch("/api/roleplay/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId, activityId: activity.id, history, message }),
      });
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }
      const data = (await response.json()) as { reply: string };
      setHistory([...nextHistory, { role: "assistant", content: data.reply }]);
    } catch {
      setError("Không gửi được tin nhắn. Vui lòng thử lại.");
    } finally {
      setSending(false);
    }
  }

  function end() {
    onSubmit({ ended: true, messageCount: history.filter((m) => m.role === "user").length });
  }

  const hasExchanged = history.some((m) => m.role === "user");

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3 text-sm">
        <p>
          <span className="font-medium">Nhân vật:</span> {activity.persona}
        </p>
        <p>
          <span className="font-medium">Tình huống:</span> {activity.scenario}
        </p>
        <p>
          <span className="font-medium">Mục tiêu:</span> {activity.goals.join("; ")}
        </p>
      </div>

      <div role="log" aria-label="Hội thoại" className="flex flex-col gap-2 rounded-xl border border-border p-3">
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chưa có tin nhắn nào — hãy bắt đầu hội thoại bên dưới.</p>
        ) : (
          history.map((m, i) => (
            <p
              key={i}
              className={
                m.role === "user"
                  ? "self-end rounded-lg bg-primary/10 px-3 py-1.5 text-sm"
                  : "self-start rounded-lg bg-muted px-3 py-1.5 text-sm"
              }
            >
              {m.content}
            </p>
          ))
        )}
      </div>

      <div className="flex gap-2">
        <label className="flex-1">
          <span className="sr-only">Nhập tin nhắn</span>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") send();
            }}
            disabled={sending}
            className="w-full rounded-lg border border-border bg-background p-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            placeholder="Nhập tin nhắn..."
          />
        </label>
        <Button type="button" onClick={send} disabled={sending || !draft.trim()}>
          {sending ? "Đang gửi…" : "Gửi"}
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {hasExchanged ? (
        <Button type="button" variant="secondary" onClick={end} className="self-start">
          Kết thúc hội thoại
        </Button>
      ) : null}
    </div>
  );
}
