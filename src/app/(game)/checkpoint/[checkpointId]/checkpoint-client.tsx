"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";

import type { CheckpointQuestion, CheckpointQuiz } from "@/schemas/content";
import { useShuffledOnMount } from "@/hooks/use-shuffled-on-mount";
import { ScoreBadge } from "@/components/game/score-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface CheckpointClientProps {
  checkpointId: string;
  quiz: CheckpointQuiz;
}

/** Stable DOM id shared by a question's `<fieldset>` (both the answering form
 * and the result view render one, never both at once) and its chip in
 * `QuestionChipStrip` — anchor target for the "quick nav" strip
 * (docs/DESIGN.md §52.4). */
function fieldsetId(quizId: string, questionId: string): string {
  return `checkpoint-question-${quizId}-${questionId}`;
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

  function scrollToQuestion(questionId: string) {
    document.getElementById(fieldsetId(quiz.id, questionId))?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const allAnswered = quiz.questions.every((q) => Boolean(selections[q.id]));

  if (result) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <QuestionChipStrip
          quiz={quiz}
          selections={selections}
          onJump={scrollToQuestion}
          isCorrect={(question) => question.options.some((o) => o.id === selections[question.id] && o.correct)}
        />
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
          <p className="flex flex-wrap items-center gap-2 text-lg font-medium">
            <span>{result.passed ? "Đạt! 🎉" : "Chưa đạt."}</span>
            <ScoreBadge percent={result.score} />
            <span className="text-sm font-normal text-muted-foreground">
              ({result.correctCount}/{result.totalCount} câu đúng)
            </span>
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

        <div className="flex flex-col gap-4">
          {quiz.questions.map((question, index) => {
            const selectedOptionId = selections[question.id];
            const isCorrect = question.options.some((o) => o.id === selectedOptionId && o.correct);
            return (
              <fieldset
                key={question.id}
                id={fieldsetId(quiz.id, question.id)}
                className={cn(
                  "flex scroll-mt-4 flex-col gap-2 rounded-xl border p-4",
                  isCorrect ? "border-emerald-500/40 bg-emerald-500/10" : "border-rose-500/40 bg-rose-500/10"
                )}
              >
                <legend className="font-medium">
                  Câu {index + 1}. {question.text}
                </legend>
                <div className="flex flex-col gap-1 text-sm">
                  {question.options.map((option) => (
                    <p key={option.id} className={cn(option.id === selectedOptionId && "font-semibold")}>
                      {option.id === selectedOptionId ? "→ " : ""}
                      {option.text}
                    </p>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <QuestionChipStrip quiz={quiz} selections={selections} onJump={scrollToQuestion} />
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
          <QuestionFieldset
            key={question.id}
            quizId={quiz.id}
            question={question}
            index={index}
            selectedOptionId={selections[question.id]}
            onSelect={(optionId) => select(question.id, optionId)}
          />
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

function QuestionFieldset({
  quizId,
  question,
  index,
  selectedOptionId,
  onSelect,
}: {
  quizId: string;
  question: CheckpointQuestion;
  index: number;
  selectedOptionId: string | undefined;
  onSelect: (optionId: string) => void;
}) {
  // Shuffled independently per question, per attempt (docs/DESIGN.md §52.2)
  // — question ORDER itself stays fixed, only each question's option order
  // randomizes.
  const options = useShuffledOnMount(question.options);

  return (
    <fieldset
      id={fieldsetId(quizId, question.id)}
      className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 scroll-mt-4"
    >
      <legend className="font-medium">
        Câu {index + 1}. {question.text}
      </legend>
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <label key={option.id} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={`checkpoint-${quizId}-${question.id}`}
              checked={selectedOptionId === option.id}
              onChange={() => onSelect(option.id)}
              className="size-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            {option.text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Sticky quick-nav chip strip (docs/DESIGN.md §52.4) — one numbered chip per
 * question, click/Enter jumps to that question's `<fieldset>`. Before
 * submitting: neutral (unanswered) vs primary (answered) via `selections`.
 * After submitting (`isCorrect` passed by the result view): green/red,
 * reusing the SAME per-question correctness check the result view's
 * `<fieldset>` coloring already uses (docs/DESIGN.md §52.3) — not a second,
 * possibly-diverging derivation of "was this one right".
 */
function QuestionChipStrip({
  quiz,
  selections,
  onJump,
  isCorrect,
}: {
  quiz: CheckpointQuiz;
  selections: Record<string, string>;
  onJump: (questionId: string) => void;
  isCorrect?: (question: CheckpointQuestion) => boolean;
}) {
  return (
    <div
      role="navigation"
      aria-label="Điều hướng nhanh tới từng câu"
      className="sticky top-0 z-10 -mx-4 flex flex-wrap gap-2 bg-background/95 px-4 py-2 backdrop-blur-sm sm:mx-0 sm:rounded-xl sm:border sm:border-border sm:px-3"
    >
      {quiz.questions.map((question, index) => {
        const answered = Boolean(selections[question.id]);
        const graded = isCorrect?.(question);
        return (
          <button
            key={question.id}
            type="button"
            onClick={() => onJump(question.id)}
            aria-label={`Đi tới câu ${index + 1}`}
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              graded === undefined
                ? answered
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
                : graded
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
            )}
          >
            {index + 1}
          </button>
        );
      })}
    </div>
  );
}
