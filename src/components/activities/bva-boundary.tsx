"use client";

import { useState } from "react";
import type { z } from "zod";

import type { BvaBoundaryActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type BvaBoundaryActivityData = z.infer<typeof BvaBoundaryActivitySchema>;

export interface BvaBoundaryActivityProps {
  activity: BvaBoundaryActivityData;
  onSubmit: (answer: unknown) => void;
}

const CLASSIFICATION_OPTIONS = [
  { value: true, label: "Hợp lệ" },
  { value: false, label: "Không hợp lệ" },
] as const;

/**
 * `bva-boundary` — each boundary point is classified valid/invalid via a
 * native `<input type="radio">` pair grouped in a `<fieldset>`/`<legend>` —
 * real radiogroup semantics with free browser-native arrow-key navigation,
 * fully keyboard-operable (no drag/mouse-only path).
 */
export function BvaBoundaryActivity({ activity, onSubmit }: BvaBoundaryActivityProps) {
  const [classifications, setClassifications] = useState<Record<string, boolean>>({});

  function classify(pointId: string, markedValid: boolean) {
    setClassifications((prev) => ({ ...prev, [pointId]: markedValid }));
  }

  function submit() {
    onSubmit({
      classifications: activity.boundaryPoints
        .filter((p) => classifications[p.id] !== undefined)
        .map((p) => ({ pointId: p.id, markedValid: classifications[p.id] })),
    });
  }

  const allClassified = activity.boundaryPoints.every((p) => classifications[p.id] !== undefined);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <p className="text-sm">
        {activity.fieldLabel}: từ {activity.min} đến {activity.max}
      </p>
      <div className="flex flex-col gap-3">
        {activity.boundaryPoints.map((point) => (
          <fieldset
            key={point.id}
            className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <legend className="font-medium">
              {point.label} ({point.value})
            </legend>
            <div className="flex gap-4">
              {CLASSIFICATION_OPTIONS.map((opt) => (
                <label key={String(opt.value)} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="radio"
                    name={`bva-${activity.id}-${point.id}`}
                    checked={classifications[point.id] === opt.value}
                    onChange={() => classify(point.id, opt.value)}
                    className="size-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <Button type="button" disabled={!allClassified} onClick={submit} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
