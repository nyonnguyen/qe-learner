"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import type { z } from "zod";

import type { FlashcardActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type FlashcardActivityData = z.infer<typeof FlashcardActivitySchema>;

export interface FlashcardActivityProps {
  activity: FlashcardActivityData;
  onSubmit: (answer: unknown) => void;
}

/** `flashcard` — each card is a single `<button>` that flips front/back on
 * click OR Enter/Space (native button activation — fully keyboard-operable).
 * Front and back faces both stay in the DOM and are 3D-rotated via CSS
 * (`transform-style: preserve-3d` + `backface-visibility: hidden`) so the
 * flip reads as a real card turn; the click handler lives on the outer
 * `<button>` so it fires no matter which face intercepts the pointer.
 * `viewedCardIds` accumulates every card that has EVER been flipped (§13.2). */
export function FlashcardActivity({ activity, onSubmit }: FlashcardActivityProps) {
  const shouldReduceMotion = useReducedMotion();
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

  const allViewed = viewed.size === activity.cards.length;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${(viewed.size / activity.cards.length) * 100}%` }}
          />
        </div>
        <span className="shrink-0 text-xs font-medium text-muted-foreground" aria-live="polite">
          Đã xem {viewed.size}/{activity.cards.length} thẻ
        </span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {activity.cards.map((card) => {
          const isFlipped = flipped.has(card.id);
          const hasBeenViewed = viewed.has(card.id);
          return (
            // `layout` (framer-motion) animates the box smoothly whenever
            // toggling `isFlipped` swaps which face is in-flow below and
            // changes this card's real height — without it, the browser
            // resizes the box on the very next paint, which reads as an
            // abrupt jump rather than an expand.
            <motion.div key={card.id} layout transition={shouldReduceMotion ? { duration: 0 } : undefined} className="[perspective:1200px]">
              <button
                type="button"
                onClick={() => toggleCard(card.id)}
                aria-pressed={isFlipped}
                aria-label={`Thẻ: ${isFlipped ? card.back : card.front}. Bấm để lật thẻ.`}
                className="group block w-full rounded-2xl text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div
                  className={cn(
                    "relative min-h-32 w-full rounded-2xl transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none",
                    "group-hover:-translate-y-0.5 group-hover:shadow-lg",
                    isFlipped && "[transform:rotateY(180deg)]"
                  )}
                >
                  {/* Front — whichever face is CURRENTLY showing stays
                      `relative` (in normal flow), so it alone drives this
                      card's height; the other face goes `absolute inset-0`
                      (out of flow — a transform never affects layout size,
                      so leaving both faces in-flow permanently, as before,
                      pre-sized every card for its longest face and nothing
                      ever visibly resized on flip). Real content runs
                      150-230 chars, front vs. back rarely the same length,
                      so this now genuinely expands/shrinks on click instead
                      of every card starting pre-inflated to fit hidden text. */}
                  <div
                    className={cn(
                      "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 text-center shadow-sm transition-colors [backface-visibility:hidden]",
                      // Viewed cards get a visibly different bg/border, not
                      // just the small checkmark badge below (docs/DESIGN.md
                      // §52.3) — same primary tint the checkmark already uses.
                      hasBeenViewed ? "border-primary/30 bg-primary/5" : "border-border bg-gradient-to-br from-card to-muted/50",
                      isFlipped ? "absolute inset-0" : "relative"
                    )}
                  >
                    {hasBeenViewed && (
                      <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary/15 text-primary">
                        <Check className="size-3" aria-hidden />
                      </span>
                    )}
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Thuật ngữ
                    </span>
                    <span className="font-medium">{card.front}</span>
                  </div>
                  {/* Back */}
                  <div
                    className={cn(
                      "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-primary/40 bg-primary/5 p-4 text-center shadow-sm [backface-visibility:hidden] [transform:rotateY(180deg)]",
                      isFlipped ? "relative" : "absolute inset-0"
                    )}
                  >
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                      Định nghĩa
                    </span>
                    <span className="font-medium">{card.back}</span>
                  </div>
                </div>
              </button>
            </motion.div>
          );
        })}
      </div>
      {allViewed && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
          <Sparkles className="size-4" aria-hidden />
          Đã xem hết! Bấm hoàn thành để tiếp tục.
        </p>
      )}
      <Button type="button" onClick={() => onSubmit({ viewedCardIds: [...viewed] })} className="self-start">
        Hoàn thành
      </Button>
    </div>
  );
}
