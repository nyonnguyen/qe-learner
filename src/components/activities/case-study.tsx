"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { z } from "zod";

import type { CaseStudyActivitySchema } from "@/schemas/content";
import { useShuffledOnMount } from "@/hooks/use-shuffled-on-mount";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { cn } from "@/lib/utils";

export type CaseStudyActivityData = z.infer<typeof CaseStudyActivitySchema>;
type CaseStudyIssue = CaseStudyActivityData["issues"][number];

export interface CaseStudyActivityProps {
  activity: CaseStudyActivityData;
  onSubmit: (answer: unknown) => void;
}

const CLASSIFICATION_OPTIONS = [
  { value: true, label: "Mâu thuẫn" },
  { value: false, label: "Không mâu thuẫn" },
] as const;

type Phase = "answering" | "review";

/**
 * `case-study` — read the scenario (like `ReadingActivity`'s body), then
 * classify each issue via a native radiogroup (`<fieldset>`/`<legend>`),
 * fully keyboard-operable (no drag/mouse-only path). Mirrors
 * `BvaBoundaryActivity` (docs/DESIGN.md §16.2).
 *
 * "Nộp bài" does NOT call the real `onSubmit` right away. It first flips
 * this component into an internal, read-only "review" phase that colors
 * each issue green/red (docs/DESIGN.md §52.3) — by the time the real
 * `onSubmit` runs, `ModulePlayerClient` unmounts this component, so that's
 * the only place left to show per-issue feedback. "Tiếp tục" in review
 * phase is what finally calls the real `onSubmit`, handing off to the
 * parent exactly as before (its own generic pass/fail panel still runs
 * after — an intentional double-feedback moment, not a bug).
 */
export function CaseStudyActivity({ activity, onSubmit }: CaseStudyActivityProps) {
  const [classifications, setClassifications] = useState<Record<string, boolean>>({});
  const [phase, setPhase] = useState<Phase>("answering");
  // Independent of `phase` (docs/DESIGN.md §52.4) — the learner can hide/show
  // the scenario at any point while still classifying issues, or later in
  // the read-only review phase; it's not tied to the submit flow at all.
  const [scenarioOpen, setScenarioOpen] = useState(true);

  const scenarioText =
    activity.scenario.source === "inline" ? activity.scenario.value : `[Nội dung tệp: ${activity.scenario.path}]`;

  function classify(issueId: string, markedConflict: boolean) {
    setClassifications((prev) => ({ ...prev, [issueId]: markedConflict }));
  }

  function submitForReal() {
    onSubmit({
      classifications: activity.issues
        .filter((i) => classifications[i.id] !== undefined)
        .map((i) => ({ issueId: i.id, markedConflict: classifications[i.id] })),
    });
  }

  const allClassified = activity.issues.every((i) => classifications[i.id] !== undefined);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div className="flex flex-col gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          aria-expanded={scenarioOpen}
          onClick={() => setScenarioOpen((prev) => !prev)}
        >
          {scenarioOpen ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
          {scenarioOpen ? "Ẩn kịch bản" : "Xem lại kịch bản"}
        </Button>
        {scenarioOpen ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <MarkdownContent text={scenarioText} />
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-3">
        {activity.issues.map((issue) => (
          <IssueFieldset
            key={issue.id}
            activityId={activity.id}
            issue={issue}
            selected={classifications[issue.id]}
            onSelect={(markedConflict) => classify(issue.id, markedConflict)}
            reviewing={phase === "review"}
          />
        ))}
      </div>
      {phase === "answering" ? (
        <Button type="button" disabled={!allClassified} onClick={() => setPhase("review")} className="self-start">
          Nộp bài
        </Button>
      ) : (
        <Button type="button" onClick={submitForReal} className="self-start">
          Tiếp tục
        </Button>
      )}
    </div>
  );
}

function IssueFieldset({
  activityId,
  issue,
  selected,
  onSelect,
  reviewing,
}: {
  activityId: string;
  issue: CaseStudyIssue;
  selected: boolean | undefined;
  onSelect: (markedConflict: boolean) => void;
  reviewing: boolean;
}) {
  // Shuffled independently per issue (docs/DESIGN.md §52.2) — issue A's
  // "Mâu thuẫn"/"Không mâu thuẫn" order is unrelated to issue B's.
  const options = useShuffledOnMount(CLASSIFICATION_OPTIONS);
  const isCorrect = selected === issue.isConflict;

  return (
    <fieldset
      className={cn(
        "flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between",
        reviewing
          ? isCorrect
            ? "border-emerald-500/40 bg-emerald-500/10"
            : "border-rose-500/40 bg-rose-500/10"
          : "border-border bg-card"
      )}
    >
      <legend className="font-medium">{issue.text}</legend>
      <div className="flex gap-4">
        {options.map((opt) => (
          <label key={String(opt.value)} className="flex items-center gap-1.5 text-sm">
            <input
              type="radio"
              name={`case-study-${activityId}-${issue.id}`}
              checked={selected === opt.value}
              disabled={reviewing}
              onChange={() => onSelect(opt.value)}
              className="size-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            {opt.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
