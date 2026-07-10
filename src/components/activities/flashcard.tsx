"use client";

import { useState } from "react";
import type { z } from "zod";

import type { FlashcardActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type FlashcardActivityData = z.infer<typeof FlashcardActivitySchema>;

export interface FlashcardActivityProps {
  activity: FlashcardActivityData;
  onSubmit: (answer: unknown) => void;
}

/** `flashcard` — each card is a single `<button>` that flips front/back on
 * click OR Enter/Space (native button activation — fully keyboard-operable).
 * `viewedCardIds` accumulates every card that has EVER been flipped (§13.2). */
export function FlashcardActivity({ activity, onSubmit }: FlashcardActivityProps) {
  const [flipped, setFlipped] = useState<Set<string>>(new Set());
  const [viewed, setViewed] = useState<Set<string>>(new Set());

  function toggleCard(id: string) {
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setViewed((prev) => new Set(prev).add(id));
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        Đã xem {viewed.size}/{activity.cards.length} thẻ
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {activity.cards.map((card) => {
          const isFlipped = flipped.has(card.id);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => toggleCard(card.id)}
              aria-pressed={isFlipped}
              aria-label={`Thẻ: ${isFlipped ? card.back : card.front}. Bấm để lật thẻ.`}
              className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card p-4 text-center text-sm transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 hover:bg-muted/40"
            >
              <span className="text-xs font-medium text-muted-foreground">
                {isFlipped ? "Định nghĩa" : "Thuật ngữ"}
              </span>
              <span className="font-medium">{isFlipped ? card.back : card.front}</span>
            </button>
          );
        })}
      </div>
      <Button type="button" onClick={() => onSubmit({ viewedCardIds: [...viewed] })} className="self-start">
        Hoàn thành
      </Button>
    </div>
  );
}
