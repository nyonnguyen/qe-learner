"use client";

import { useState } from "react";
import type { z } from "zod";

import type { PyramidBuilderActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type PyramidBuilderActivityData = z.infer<typeof PyramidBuilderActivitySchema>;

export interface PyramidBuilderActivityProps {
  activity: PyramidBuilderActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `pyramid-builder` — §13.3 REQUIRES a non-drag-only interaction path: each
 * item gets a `<select>` of every tier (the PRIMARY, fully keyboard-operable
 * interaction) instead of dragging items onto pyramid tiers. Mirrors
 * `EpPartitionActivity` (docs/DESIGN.md §16.1).
 */
export function PyramidBuilderActivity({ activity, onSubmit }: PyramidBuilderActivityProps) {
  const [assignments, setAssignments] = useState<Record<string, string>>({});

  function assign(itemId: string, tierId: string) {
    setAssignments((prev) => ({ ...prev, [itemId]: tierId }));
  }

  function submit() {
    onSubmit({
      assignments: activity.items
        .filter((i) => assignments[i.id])
        .map((i) => ({ itemId: i.id, tierId: assignments[i.id] })),
    });
  }

  const allAssigned = activity.items.every((i) => Boolean(assignments[i.id]));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div aria-hidden className="flex flex-col items-center gap-0.5">
        {[...activity.tiers].reverse().map((tier, reversedIndex) => {
          const index = activity.tiers.length - 1 - reversedIndex;
          return (
            <div
              key={tier.id}
              className="rounded bg-primary/10 py-1 text-center text-xs text-muted-foreground"
              style={{ width: `${100 - index * (60 / Math.max(activity.tiers.length - 1, 1))}%` }}
            >
              {tier.label}
            </div>
          );
        })}
      </div>
      <div className="flex flex-col gap-2">
        {activity.items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:gap-3"
          >
            <span className="min-w-0 flex-1 font-medium">{item.label}</span>
            <label className="flex flex-1 flex-col gap-1 text-sm">
              <span className="sr-only">Tầng cho &quot;{item.label}&quot;</span>
              <select
                value={assignments[item.id] ?? ""}
                onChange={(e) => assign(item.id, e.target.value)}
                aria-label={`Tầng cho ${item.label}`}
                className="rounded-lg border border-border bg-background p-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">-- Chọn tầng --</option>
                {activity.tiers.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
      </div>
      <Button type="button" disabled={!allAssigned} onClick={submit} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
