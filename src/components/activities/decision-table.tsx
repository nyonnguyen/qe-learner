"use client";

import { useState } from "react";
import type { z } from "zod";

import type { DecisionTableActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type DecisionTableActivityData = z.infer<typeof DecisionTableActivitySchema>;

export interface DecisionTableActivityProps {
  activity: DecisionTableActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `decision-table` — conditions per rule are GIVEN (read-only ✓/✗), the
 * learner fills in the action values via native checkboxes (docs/DESIGN.md
 * §18.1). Real `<table>` markup with `<th scope="row"/"col">` for correct
 * screen-reader semantics; every checkbox is a native input, fully
 * keyboard-operable.
 */
export function DecisionTableActivity({ activity, onSubmit }: DecisionTableActivityProps) {
  const [values, setValues] = useState<Record<string, boolean[]>>({});

  function toggle(ruleId: string, actionIndex: number) {
    setValues((prev) => {
      const current = prev[ruleId] ?? activity.actions.map(() => false);
      const next = [...current];
      next[actionIndex] = !next[actionIndex];
      return { ...prev, [ruleId]: next };
    });
  }

  function submit() {
    onSubmit({
      ruleActionValues: activity.rules.map((rule) => ({
        ruleId: rule.id,
        actionValues: values[rule.id] ?? activity.actions.map(() => false),
      })),
    });
  }

  const allTouched = activity.rules.every((rule) => Boolean(values[rule.id]));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-card">
              <th scope="col" className="border-b border-border p-2 text-left font-medium">
                Rule
              </th>
              {activity.conditions.map((condition) => (
                <th key={condition} scope="col" className="border-b border-border p-2 text-left font-medium">
                  {condition}
                </th>
              ))}
              {activity.actions.map((action) => (
                <th key={action} scope="col" className="border-b border-border p-2 text-left font-medium">
                  {action}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activity.rules.map((rule) => (
              <tr key={rule.id}>
                <th scope="row" className="border-b border-border p-2 text-left font-medium">
                  {rule.id}
                </th>
                {rule.conditionValues.map((value, i) => (
                  <td key={i} className="border-b border-border p-2 text-muted-foreground">
                    {value ? "✓" : "✗"}
                  </td>
                ))}
                {activity.actions.map((action, actionIndex) => (
                  <td key={action} className="border-b border-border p-2">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={values[rule.id]?.[actionIndex] ?? false}
                        onChange={() => toggle(rule.id, actionIndex)}
                        aria-label={`${action} cho ${rule.id}`}
                        className="size-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      />
                    </label>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button type="button" disabled={!allTouched} onClick={submit} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
