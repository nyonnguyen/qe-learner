"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, PartyPopper } from "lucide-react";

import type { ClientSafeActivity, ClientSafeContentModule } from "@/schemas/content";
import type { ModuleNavStatus } from "@/lib/game";
import { gradeActivity, type GradeResult } from "@/lib/grading";
import { ActivityRenderer } from "@/components/activities/activity-renderer";
import { Button, buttonVariants } from "@/components/ui/button";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { ScoreBadge } from "@/components/game/score-badge";
import { ActivityReviewDrawer } from "@/components/game/activity-review-drawer";
import { cn } from "@/lib/utils";

/**
 * `grading.mode === "rubric-ai"` (only `testcase-writer`/`bug-report`/
 * `prompt-writer` can be authored this way) needs a real AI provider call —
 * that requires API keys that must never reach the client bundle, so it
 * can't run via the local synchronous `gradeActivity()` like every other
 * activity type. Instead it calls `POST /api/grade/rubric-ai` (server-only,
 * docs/DESIGN.md §21), which itself falls back to the same rule-based
 * structural check when no AI provider is configured.
 *
 * `grading.mode === "sandbox-exec"` (only `code-sandbox`, docs/DESIGN.md §27)
 * needs the server-only `subjectCorrectImpl`/`subjectBuggyImpl` (never sent
 * to the client — see `ClientSafeActivity`) PLUS a real Docker sandbox run,
 * so it likewise calls a dedicated server route
 * (`POST /api/sandbox/run-code-test`, §27.7) instead of the local grader.
 *
 * Every other activity type's behavior is completely unchanged by either
 * branch.
 */
async function gradeCurrentActivity(activity: ClientSafeActivity, moduleId: string, answer: unknown): Promise<GradeResult> {
  if (activity.grading.mode === "rubric-ai") {
    const values = typeof answer === "object" && answer !== null && "values" in answer ? (answer as { values: string[] }).values : [];
    const response = await fetch("/api/grade/rubric-ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moduleId, activityId: activity.id, values }),
    });
    if (!response.ok) {
      throw new Error(`Lỗi khi chấm bài (HTTP ${response.status})`);
    }
    return (await response.json()) as GradeResult;
  }

  if (activity.grading.mode === "sandbox-exec") {
    const code = typeof answer === "object" && answer !== null && "code" in answer ? (answer as { code: string }).code : "";
    const response = await fetch("/api/sandbox/run-code-test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moduleId, activityId: activity.id, code }),
    });
    if (!response.ok) {
      throw new Error(`Lỗi khi chạy sandbox (HTTP ${response.status})`);
    }
    const body = (await response.json()) as {
      passed: boolean;
      score: number;
      correctImplResult: { passed: boolean; output: string };
      buggyImplResult: { passed: boolean; output: string };
    };
    return {
      score: body.score,
      passed: body.passed,
      feedback: { correctImplResult: body.correctImplResult, buggyImplResult: body.buggyImplResult },
    };
  }

  return gradeActivity(activity, answer);
}

export interface ModulePlayerClientProps {
  module: ClientSafeContentModule;
  /** Where the "← back" link (top of the player) and the summary screen's
   * "Tiếp tục" button navigate to. Generalized (docs/DESIGN.md §46.5) from a
   * hard-coded `planetSlug` (→ `/planet/${planetSlug}`) so this component can
   * be reused by the DLC module player (`/dlc/module/[id]`), which has no
   * planet to link back to. No default — every caller has an obvious "back"
   * destination it already knows (the planet page, or `/dlc`). */
  backHref: string;
  /** Display text for the top "← {backLabel}" link. */
  backLabel: string;
  /** `POST` target for each activity submission. Defaults to the core
   * progress route so existing callers (the main module player) keep their
   * exact previous behavior unchanged; DLC passes `/api/dlc/activity-run`
   * (docs/DESIGN.md §46.4). */
  activityRunEndpoint?: string;
}

interface ActivityRunRecord {
  attempted: boolean;
  lastResult?: GradeResult;
}

type Phase = "theory" | "answering" | "feedback" | "summary";

interface ActivityRunResponse {
  xp: number;
  xpAwarded: number;
  moduleStatus: Record<string, ModuleNavStatus>;
  badges: string[];
  newlyEarnedBadges: string[];
}

/**
 * Module Player (§13.4 DESIGN.md) — opens on a `TheoryScreen` (module's
 * `theory`, read once before activity 0 starts, §53) then sequences
 * `module.activities[]` one at a time. Each activity: render via
 * `ActivityRenderer` -> user submits ->
 * `gradeCurrentActivity()` grades it (CLIENT-SIDE `gradeActivity()` for
 * instant feedback on every type except `rubric-ai`, which needs a
 * server round-trip — see its comment, §21 DESIGN.md) -> the result is
 * POSTed to `POST /api/progress/activity-run` (contract unchanged — server
 * does not re-grade the SCORE itself, §14 decision log) -> feedback panel
 * shown with "Làm lại" (retry — unlimited, §6.1) / "Tiếp tục" (advance; never
 * auto-skips an already-passed activity, per spec). After the last activity,
 * shows a summary screen (session XP total, newly-earned badges, confetti
 * gated on `prefers-reduced-motion`).
 */
export function ModulePlayerClient({
  module,
  backHref,
  backLabel,
  activityRunEndpoint = "/api/progress/activity-run",
}: ModulePlayerClientProps) {
  const shouldReduceMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const activities = module.activities;

  const [index, setIndex] = useState(0);
  const [attemptCounters, setAttemptCounters] = useState<Record<string, number>>({});
  const [records, setRecords] = useState<Record<string, ActivityRunRecord>>({});
  const [phase, setPhase] = useState<Phase>("theory");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sessionXp, setSessionXp] = useState(0);
  const [sessionBadges, setSessionBadges] = useState<string[]>([]);
  const [lastModuleStatus, setLastModuleStatus] = useState<ModuleNavStatus | undefined>();

  const currentActivity = activities[index];
  const attemptedCount = Object.values(records).filter((r) => r.attempted).length;

  async function handleSubmit(answer: unknown) {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const grade = await gradeCurrentActivity(currentActivity, module.id, answer);

      const response = await fetch(activityRunEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleId: module.id,
          activityId: currentActivity.id,
          score: grade.score,
          passed: grade.passed,
          payload: answer,
          feedback: grade.feedback,
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(
          typeof body?.error === "string" ? body.error : `Lỗi khi nộp bài (HTTP ${response.status})`
        );
      }

      const body = (await response.json()) as ActivityRunResponse;

      setRecords((prev) => ({
        ...prev,
        [currentActivity.id]: { attempted: true, lastResult: grade },
      }));
      setSessionXp((prev) => prev + body.xpAwarded);
      setSessionBadges((prev) => Array.from(new Set([...prev, ...body.newlyEarnedBadges])));
      setLastModuleStatus(body.moduleStatus[module.id]);

      // The map/planet pages read `GET /api/progress/state` through the same
      // `QueryClient` instance (shared across the whole (game) route group by
      // `GameLayout`, which stays mounted across client-side navigations).
      // Without invalidating here, navigating back after this submit would
      // show STALE module/XP status for up to `staleTime` (10s) — a real bug,
      // not just a test artifact. Invalidate (not refetch here — nobody's
      // looking at that query on this page) so the next mount of map/planet
      // refetches fresh data instead of serving the cached pre-submit state.
      queryClient.invalidateQueries({ queryKey: ["progress-state"] });
      setPhase("feedback");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Lỗi không xác định.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleRetry() {
    setAttemptCounters((prev) => ({
      ...prev,
      [currentActivity.id]: (prev[currentActivity.id] ?? 0) + 1,
    }));
    setPhase("answering");
  }

  function handleContinue() {
    if (index + 1 < activities.length) {
      setIndex((prev) => prev + 1);
      setPhase("answering");
    } else {
      setPhase("summary");
    }
  }

  if (phase === "theory") {
    return (
      <TheoryScreen
        module={module}
        backHref={backHref}
        backLabel={backLabel}
        onStart={() => setPhase("answering")}
      />
    );
  }

  if (phase === "summary") {
    return (
      <SummaryScreen
        backHref={backHref}
        sessionXp={sessionXp}
        sessionBadges={sessionBadges}
        moduleCompleted={lastModuleStatus === "COMPLETED"}
        shouldReduceMotion={Boolean(shouldReduceMotion)}
        activities={activities}
        records={records}
      />
    );
  }

  const currentResult = records[currentActivity.id]?.lastResult;
  const progressPercent = activities.length === 0 ? 0 : Math.round((attemptedCount / activities.length) * 100);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link
        href={backHref}
        className="w-fit text-sm text-ink-dim transition-colors hover:text-signal"
      >
        ← {backLabel}
      </Link>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-sm text-ink-dim">
          <span className="silkscreen">
            Hoạt động {index + 1}/{activities.length}
          </span>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs tabular-nums text-ink-dim">
              {attemptedCount}/{activities.length} đã nộp
            </span>
            <ActivityReviewDrawer
              activities={activities}
              index={index}
              theory={module.theory}
              moduleTitle={module.title}
            />
          </div>
        </div>
        <div
          role="progressbar"
          aria-valuenow={attemptedCount}
          aria-valuemin={0}
          aria-valuemax={activities.length}
          aria-label="Tiến độ module"
          className="h-2 w-full overflow-hidden rounded-full bg-board-raised ring-1 ring-hairline"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-signal/70 to-signal transition-all duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Feedback is physical (docs/DESIGN.md §60): the panel itself pulses green
          when the answer lands and red when it doesn't, and keeps a tinted border
          while the result is on screen. Both pulses are animations, so
          prefers-reduced-motion drops them — the border tint and the worded
          result in `FeedbackPanel` carry the same information without motion. */}
      <div
        key={`${currentActivity.id}-${attemptCounters[currentActivity.id] ?? 0}`}
        className={cn(
          "panel rounded-2xl p-5 transition-colors",
          phase === "feedback" && currentResult?.passed && "pulse-ok border-ok/40",
          phase === "feedback" && currentResult && !currentResult.passed && "pulse-warn border-power/40"
        )}
      >
        <h2 className="mb-3 font-heading text-lg font-semibold text-ink">{currentActivity.title}</h2>
        {phase === "answering" ? (
          <ActivityRenderer activity={currentActivity} moduleId={module.id} onSubmit={handleSubmit} />
        ) : (
          <FeedbackPanel
            result={currentResult}
            onRetry={handleRetry}
            onContinue={handleContinue}
            isLast={index + 1 >= activities.length}
          />
        )}
      </div>

      {submitError ? (
        <p role="alert" className="text-sm text-destructive">
          {submitError}
        </p>
      ) : null}
      {submitting ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Đang chấm bài…
        </p>
      ) : null}
    </div>
  );
}

/**
 * Shown once before the first activity of a module-player session
 * (docs/DESIGN.md §53) — the module's `theory` (required on every module,
 * §5.2) is authored specifically because activities reference it (e.g.
 * module 1.2.4's `state-diagram` prompt says "Dựa vào mô tả luồng rút tiền
 * của máy ATM ở phần lý thuyết"), so it must be read before answering, not
 * just available on request. Renders the same inline-`MdxRef` pattern as
 * `ReadingActivity`/`CaseStudyActivity`, through `MarkdownContent`.
 */
function TheoryScreen({
  module,
  backHref,
  backLabel,
  onStart,
}: {
  module: ClientSafeContentModule;
  backHref: string;
  backLabel: string;
  onStart: () => void;
}) {
  const theoryText =
    module.theory.source === "inline" ? module.theory.value : `[Nội dung tệp: ${module.theory.path}]`;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href={backHref} className="w-fit text-sm text-ink-dim transition-colors hover:text-signal">
        ← {backLabel}
      </Link>
      <div className="flex flex-col gap-2">
        <p className="silkscreen">Lý thuyết</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">{module.title}</h1>
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-dim">
          {module.objective.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>
      <div className="panel rounded-2xl p-5">
        <MarkdownContent text={theoryText} />
      </div>
      <Button type="button" onClick={onStart} className="self-start">
        Bắt đầu
      </Button>
    </div>
  );
}

function FeedbackPanel({
  result,
  onRetry,
  onContinue,
  isLast,
}: {
  result?: GradeResult;
  onRetry: () => void;
  onContinue: () => void;
  isLast: boolean;
}) {
  if (!result) return null;

  return (
    <div className="flex flex-col gap-3">
      <p
        role="status"
        className={cn(
          "flex items-center gap-2 rounded-xl p-3 text-sm font-medium ring-1",
          result.passed ? "bg-ok/15 text-ok ring-ok/30" : "bg-power/15 text-power ring-power/30"
        )}
      >
        {result.passed ? <CheckCircle2 className="size-4 shrink-0" aria-hidden /> : null}
        {result.passed ? `Đúng! Điểm: ${result.score}/100.` : `Chưa đạt. Điểm: ${result.score}/100.`}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onRetry}>
          Làm lại
        </Button>
        <Button type="button" onClick={onContinue}>
          {isLast ? "Xem tổng kết" : "Tiếp tục"}
        </Button>
      </div>
    </div>
  );
}

function SummaryScreen({
  backHref,
  sessionXp,
  sessionBadges,
  moduleCompleted,
  shouldReduceMotion,
  activities,
  records,
}: {
  backHref: string;
  sessionXp: number;
  sessionBadges: string[];
  moduleCompleted: boolean;
  shouldReduceMotion: boolean;
  activities: ClientSafeActivity[];
  records: Record<string, ActivityRunRecord>;
}) {
  const showConfetti = moduleCompleted && !shouldReduceMotion;
  // Every activity has a record by the time `phase === "summary"` is
  // reached — the player never auto-skips a passed activity (docs/DESIGN.md
  // §52.1), so `lastResult` below can't be missing here.
  const averageScore =
    activities.reduce((sum, activity) => sum + records[activity.id]!.lastResult!.score, 0) / activities.length;

  return (
    <div
      data-testid="module-summary"
      className="mx-auto flex max-w-xl flex-col items-center gap-6 py-8 text-center"
    >
      {showConfetti ? <Confetti /> : null}
      <PartyPopper className="size-12 text-signal" aria-hidden />
      <p className="silkscreen">Tổng kết phiên</p>
      <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">
        {moduleCompleted ? "Hoàn thành module!" : "Đã nộp xong toàn bộ hoạt động"}
      </h1>
      <ScoreBadge percent={averageScore} />
      <p className="text-lg text-ink-dim">
        <span className="font-mono font-semibold tabular-nums text-signal">+{sessionXp} XP</span> trong phiên này.
      </p>
      {sessionBadges.length > 0 ? (
        <p className="text-sm text-ink-dim">Huy hiệu mới: {sessionBadges.join(", ")}</p>
      ) : null}
      {moduleCompleted && shouldReduceMotion ? (
        <p role="status" className="text-sm text-ink-dim">
          🎉 Chúc mừng bạn đã hoàn thành module này!
        </p>
      ) : null}
      <Link href={backHref} className={cn(buttonVariants({ variant: "default" }))}>
        Tiếp tục
      </Link>
    </div>
  );
}

function Confetti() {
  const pieces = Array.from({ length: 24 }, (_, i) => i);
  const colors = [
    "var(--planet-accent-1)",
    "var(--planet-accent-2)",
    "var(--planet-accent-3)",
    "var(--planet-accent-4)",
    "var(--planet-accent-5)",
    "var(--planet-accent-6)",
  ];

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((i) => {
        const left = (i * 37) % 100;
        const delay = (i % 6) * 0.08;
        const color = colors[i % colors.length];
        return (
          <motion.span
            key={i}
            initial={{ y: -20, opacity: 0, rotate: 0 }}
            animate={{ y: "100vh", opacity: [0, 1, 1, 0], rotate: 360 }}
            transition={{ duration: 2.2, delay, ease: "easeIn" }}
            className="absolute top-0 size-2 rounded-sm"
            style={{ left: `${left}%`, background: color }}
          />
        );
      })}
    </div>
  );
}
