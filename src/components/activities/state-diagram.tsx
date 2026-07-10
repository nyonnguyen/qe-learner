"use client";

import { useState } from "react";
import type { z } from "zod";

import type { StateDiagramActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type StateDiagramActivityData = z.infer<typeof StateDiagramActivitySchema>;

export interface StateDiagramActivityProps {
  activity: StateDiagramActivityData;
  onSubmit: (answer: unknown) => void;
}

interface DraftTransition {
  from: string;
  to: string;
}

/**
 * `state-diagram` — build (not classify) the transition set via two
 * `<select>` dropdowns + "Thêm" (add), with a removable list of added
 * transitions (docs/DESIGN.md §18.2). No mouse-drag-only path — entirely
 * keyboard-operable via native `<select>`/`<button>`.
 */
export function StateDiagramActivity({ activity, onSubmit }: StateDiagramActivityProps) {
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [transitions, setTransitions] = useState<DraftTransition[]>([]);

  function addTransition() {
    if (!fromId || !toId) return;
    setTransitions((prev) => [...prev, { from: fromId, to: toId }]);
    setFromId("");
    setToId("");
  }

  function removeTransition(index: number) {
    setTransitions((prev) => prev.filter((_, i) => i !== index));
  }

  function submit() {
    onSubmit({ transitions });
  }

  function labelFor(stateId: string): string {
    return activity.states.find((s) => s.id === stateId)?.label ?? stateId;
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-3 text-sm">
        {activity.states.map((state) => (
          <span key={state.id} className="rounded-full border border-border px-2.5 py-1">
            {state.label}
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
        <label className="flex flex-1 flex-col gap-1 text-sm">
          <span>Từ trạng thái</span>
          <select
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            aria-label="Từ trạng thái"
            className="rounded-lg border border-border bg-background p-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">-- Chọn --</option>
            {activity.states.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm">
          <span>Đến trạng thái</span>
          <select
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            aria-label="Đến trạng thái"
            className="rounded-lg border border-border bg-background p-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">-- Chọn --</option>
            {activity.states.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <Button type="button" variant="secondary" disabled={!fromId || !toId} onClick={addTransition}>
          Thêm chuyển tiếp
        </Button>
      </div>

      <ul className="flex flex-col gap-2">
        {transitions.map((t, i) => (
          <li
            key={`${t.from}-${t.to}-${i}`}
            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-2 text-sm"
          >
            <span>
              {labelFor(t.from)} → {labelFor(t.to)}
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={() => removeTransition(i)}>
              Xoá
            </Button>
          </li>
        ))}
      </ul>

      <Button type="button" disabled={transitions.length === 0} onClick={submit} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
