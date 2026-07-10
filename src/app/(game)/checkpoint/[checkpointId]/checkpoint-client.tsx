"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";

import type { CheckpointQuiz } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export interface CheckpointClientProps {
  checkpointId: string;
  quiz: CheckpointQuiz;
}

interface SubmitResult {
  score: number;
  passed: boolean;
  correctCount: number;
  totalCount: number;
}

/**
 * Checkpoint quiz UI — "Foundation Alert" killer feature (docs/DESIGN.md
 * §19). Single-select per question via native radio (`fieldset`/`legend`,
 * mirrors `BvaBoundaryActivity` — fully keyboard-operable, no drag/mouse-only
 * path). Retry is unlimited (same policy as regular activities, §6.1) — a
 * failed attempt just re-enables the form, no lockout.
 */
export function CheckpointClient({ checkpointId, quiz }: CheckpointClientProps) {
  const queryClient = useQueryClient();
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function select(questionId: string, optionId: string) {
    setSelections((prev) => ({ ...prev, [questionId]: optionId }));
  }

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/checkpoint/${checkpointId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedOptionIds: selections }),
      });
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }
      const data = (await response.json()) as SubmitResult;
      setResult(data);
      // A passing checkpoint unlocks other modules going forward — the map/
      // planet pages read progress state via TanStack Query, so invalidate it
      // now (same pattern as ModulePlayerClient, docs/DESIGN.md §13.4).
      queryClient.invalidateQueries({ queryKey: ["progress-state"] });
    } catch {
      setError("Không nộp được bài. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  function retry() {
    setResult(null);
    setSelections({});
  }

  const allAnswered = quiz.questions.every((q) => Boolean(selections[q.id]));

  if (result) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <span className="flex items-center gap-1.5 text-sm text-amber-600 dark:text-amber-400">
            <ShieldAlert className="size-4" aria-hidden />
            Checkpoint nền tảng
          </span>
          <h1 className="font-heading text-2xl font-semibold">{quiz.title}</h1>
        </header>
        <div
          role="status"
          data-testid="checkpoint-result"
          data-passed={result.passed}
          className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5"
        >
          <p className="text-lg font-medium">
            {result.passed ? "Đạt! 🎉" : "Chưa đạt."} Điểm: {result.score}/100 ({result.correctCount}/
            {result.totalCount} câu đúng).
          </p>
          {result.passed ? (
            <Link href="/map" className="text-primary underline underline-offset-4">
              ← Về bản đồ hành tinh
            </Link>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Ôn lại kiến thức nền tảng rồi thử lại — không giới hạn số lần làm.
              </p>
              <Button type="button" variant="secondary" onClick={retry} className="self-start">
                Làm lại
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <span className="flex items-center gap-1.5 text-sm text-amber-600 dark:text-amber-400">
          <ShieldAlert className="size-4" aria-hidden />
          Checkpoint nền tảng
        </span>
        <h1 className="font-heading text-2xl font-semibold">{quiz.title}</h1>
        <p className="text-muted-foreground">
          Trả lời đúng ít nhất {quiz.passingScore}% để mở khoá nội dung yêu cầu checkpoint này.
        </p>
      </header>

      <div className="flex flex-col gap-4">
        {quiz.questions.map((question, index) => (
          <fieldset key={question.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
            <legend className="font-medium">
              Câu {index + 1}. {question.text}
            </legend>
            <div className="flex flex-col gap-2">
              {question.options.map((option) => (
                <label key={option.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={`checkpoint-${quiz.id}-${question.id}`}
                    checked={selections[question.id] === option.id}
                    onChange={() => select(question.id, option.id)}
                    className="size-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                  {option.text}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="button" disabled={!allAnswered || submitting} onClick={submit} className="self-start">
        {submitting ? "Đang chấm bài…" : "Nộp bài"}
      </Button>
    </div>
  );
}
