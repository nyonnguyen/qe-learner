"use client";

import { useState } from "react";
import type { z } from "zod";

import type { EpPartitionActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type EpPartitionActivityData = z.infer<typeof EpPartitionActivitySchema>;

export interface EpPartitionActivityProps {
  activity: EpPartitionActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `ep-partition` — §13.3 REQUIRES a non-drag-only interaction path: each
 * value gets a `<select>` of every partition (the PRIMARY, fully
 * keyboard-operable interaction) instead of dragging values into columns.
 */
export function EpPartitionActivity({ activity, onSubmit }: EpPartitionActivityProps) {
  const [assignments, setAssignments] = useState<Record<string, string>>({});

  function assign(valueId: string, partitionId: string) {
    setAssignments((prev) => ({ ...prev, [valueId]: partitionId }));
  }

  function submit() {
    onSubmit({
      assignments: activity.values
        .filter((v) => assignments[v.id])
        .map((v) => ({ valueId: v.id, partitionId: assignments[v.id] })),
    });
  }

  const allAssigned = activity.values.every((v) => Boolean(assignments[v.id]));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <p className="text-sm">{activity.domainDescription}</p>
      <div className="flex flex-col gap-2">
        {activity.values.map((value) => (
          <div
            key={value.id}
            className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:gap-3"
          >
            <span className="min-w-0 flex-1 font-medium">{value.value}</span>
            <label className="flex flex-1 flex-col gap-1 text-sm">
              <span className="sr-only">Phân vùng cho giá trị &quot;{value.value}&quot;</span>
              <select
                value={assignments[value.id] ?? ""}
                onChange={(e) => assign(value.id, e.target.value)}
                aria-label={`Phân vùng cho giá trị ${value.value}`}
                className="rounded-lg border border-border bg-background p-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">-- Chọn phân vùng --</option>
                {activity.partitions.map((partition) => (
                  <option key={partition.id} value={partition.id}>
                    {partition.label}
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
