"use client";

import { useState } from "react";

import type { ClientSafeActivity } from "@/schemas/content";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/ui/markdown-content";

export type CodeSandboxActivityData = Extract<ClientSafeActivity, { type: "code-sandbox" }>;

export interface CodeSandboxActivityProps {
  activity: CodeSandboxActivityData;
  /** Needed to call `/api/sandbox/run-code-test`, keyed by `(moduleId,
   * activityId)` — same reason `roleplay-ai` needs it (docs/DESIGN.md §22.2). */
  moduleId: string;
  onSubmit: (answer: unknown) => void;
}

interface ImplResult {
  passed: boolean;
  output: string;
}

interface RunResponse {
  passed: boolean;
  score: number;
  correctImplResult: ImplResult;
  buggyImplResult: ImplResult;
}

/**
 * `code-sandbox` — a plain `<textarea>` code editor (no Monaco/CodeMirror in
 * V1, matching this project's other activity components) pre-filled with
 * `starterCode`, plus a "Chạy test" button that calls the sandbox route for
 * LIVE feedback while the learner iterates, and a separate "Nộp bài" button
 * that hands the final code off to `ModulePlayerClient` via `onSubmit` —
 * which itself calls the same route again (via `gradeCurrentActivity`'s
 * `sandbox-exec` branch, docs/DESIGN.md §27.7) to produce the authoritative
 * score. `subjectCorrectImpl`/`subjectBuggyImpl` never reach this component
 * at all — `activity`'s type (`ClientSafeActivity`) doesn't even have those
 * fields (see `src/lib/content/index.ts`'s `toClientSafeModule`).
 *
 * "Nộp bài" is deliberately disabled until at least one "Chạy test" run has
 * completed — a judgment call (not explicitly required by the design doc):
 * this activity's whole pedagogical point is "prove your test can fail", so
 * nudging the learner to actually see a result before submitting fits the
 * lesson better than allowing a blind submit. Unlimited retries (via the
 * Module Player's existing "Làm lại") are unaffected.
 */
export function CodeSandboxActivity({ activity, moduleId, onSubmit }: CodeSandboxActivityProps) {
  const [code, setCode] = useState(activity.starterCode);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RunResponse | null>(null);

  async function runTests() {
    if (running) return;
    setRunning(true);
    setError(null);
    try {
      const response = await fetch("/api/sandbox/run-code-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId, activityId: activity.id, code }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(typeof body?.message === "string" ? body.message : `Lỗi khi chạy sandbox (HTTP ${response.status})`);
      }
      const body = (await response.json()) as RunResponse;
      setResult(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi không xác định.");
    } finally {
      setRunning(false);
    }
  }

  function submit() {
    onSubmit({ code });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>

      <div className="rounded-xl border border-border bg-card p-3">
        <p className="text-sm font-medium">Mô tả hàm cần test:</p>
        <MarkdownContent text={activity.subjectDescription} className="mt-1 text-muted-foreground" />
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Code test của bạn</span>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={10}
          spellCheck={false}
          className="rounded-lg border border-border bg-background p-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={running} onClick={runTests}>
          {running ? "Đang chạy…" : "Chạy test"}
        </Button>
        <Button type="button" disabled={!result || running} onClick={submit}>
          Nộp bài
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {result ? (
        <div role="status" className="flex flex-col gap-2 rounded-xl border border-border p-3 text-sm">
          <ImplResultRow label="Chạy với implementation ĐÚNG (phải PASS)" implResult={result.correctImplResult} expectPass />
          <ImplResultRow label="Chạy với implementation CÓ BUG (phải FAIL — bắt được bug)" implResult={result.buggyImplResult} expectPass={false} />
          <p className={result.passed ? "font-medium text-emerald-600 dark:text-emerald-400" : "font-medium text-amber-600 dark:text-amber-400"}>
            {result.passed ? "Test của bạn hợp lệ — đã chứng minh được test có thể FAIL đúng lúc." : "Test chưa đạt — xem chi tiết ở trên."}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function ImplResultRow({
  label,
  implResult,
  expectPass,
}: {
  label: string;
  implResult: ImplResult;
  expectPass: boolean;
}) {
  const good = implResult.passed === expectPass;
  return (
    <div className="flex flex-col gap-0.5">
      <p className={good ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}>
        {good ? "✓" : "✗"} {label} — {implResult.passed ? "PASS" : "FAIL"}
      </p>
      {!good && implResult.output ? (
        <pre className="whitespace-pre-wrap rounded-md bg-muted p-2 text-xs text-muted-foreground">{implResult.output}</pre>
      ) : null}
    </div>
  );
}
