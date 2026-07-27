"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Send } from "lucide-react";

import { Button } from "@/components/ui/button";

// Gửi recommend cho ĐÚNG học viên đang xem (docs/DESIGN.md §59.6) — dùng lại
// `POST /api/admin/notifications` với `target: [userId]`, không có endpoint
// riêng. `inProgress` là các module học viên đang làm dở: gợi ý đúng chỗ họ
// đang tắc là việc thường xuyên nhất, nên để sẵn 1 cú bấm.
export function RecommendPanel({
  userId,
  learnerLabel,
  inProgress,
}: {
  userId: string;
  learnerLabel: string;
  inProgress: { href: string; label: string }[];
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [linkHref, setLinkHref] = useState("");

  const send = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, linkHref: linkHref || null, target: [userId] }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.error ?? `HTTP ${response.status}`);
      return json as { created: number; type: string };
    },
    onSuccess: () => {
      setTitle("");
      setBody("");
      setLinkHref("");
    },
  });

  return (
    <section className="rounded-xl border border-border bg-card/40 p-4">
      <h2 className="font-heading text-lg font-semibold">Gửi gợi ý riêng cho {learnerLabel}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Tiêu đề
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            placeholder="vd: Ôn lại EP trước khi làm tiếp"
            className="rounded-md border border-input bg-background px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Link bài học
          <input
            value={linkHref}
            onChange={(event) => setLinkHref(event.target.value)}
            placeholder="/module/1.2.1"
            className="rounded-md border border-input bg-background px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          Nội dung
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={3}
            maxLength={4000}
            className="resize-y rounded-md border border-input bg-background px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>

      {inProgress.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Đang làm dở:</span>
          {inProgress.map((module) => (
            <button
              key={module.href}
              type="button"
              onClick={() => setLinkHref(module.href)}
              className="rounded-full border border-border px-2.5 py-1 text-xs transition hover:border-primary/50"
            >
              {module.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex items-center gap-3">
        <Button
          onClick={() => send.mutate()}
          disabled={title.trim().length === 0 || body.trim().length === 0 || send.isPending}
          className="gap-1.5"
        >
          <Send className="size-4" aria-hidden />
          {send.isPending ? "Đang gửi…" : "Gửi gợi ý"}
        </Button>
        {send.isError ? <span className="text-sm text-destructive">{(send.error as Error).message}</span> : null}
        {send.isSuccess ? <span className="text-sm text-emerald-500">Đã gửi.</span> : null}
      </div>
    </section>
  );
}
