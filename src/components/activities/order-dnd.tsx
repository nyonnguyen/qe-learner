"use client";

import { useState, type DragEvent } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { z } from "zod";

import type { OrderDndActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type OrderDndActivityData = z.infer<typeof OrderDndActivitySchema>;

export interface OrderDndActivityProps {
  activity: OrderDndActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `order-dnd` — §13.3 REQUIRES a non-drag-only interaction path: every item
 * has ▲/▼ buttons that swap it with its neighbor (the PRIMARY, fully
 * keyboard-operable interaction, reachable via Tab + activated via
 * Enter/Space). Mouse drag-and-drop is layered on top as an ADDITIONAL
 * (not required) way to reorder.
 */
export function OrderDndActivity({ activity, onSubmit }: OrderDndActivityProps) {
  // Deliberately NOT the correct order (declared order reversed) so the
  // exercise is meaningful; deterministic (no `Math.random`) for
  // test/hydration stability.
  const [order, setOrder] = useState<string[]>(() => [...activity.items].map((i) => i.id).reverse());
  const itemsById = new Map(activity.items.map((item) => [item.id, item]));

  function move(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= order.length) return;
    setOrder((prev) => {
      const next = [...prev];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  }

  function handleDragStart(e: DragEvent<HTMLLIElement>, index: number) {
    e.dataTransfer.setData("text/plain", String(index));
  }

  function handleDrop(e: DragEvent<HTMLLIElement>, targetIndex: number) {
    e.preventDefault();
    const sourceIndex = Number(e.dataTransfer.getData("text/plain"));
    if (Number.isNaN(sourceIndex) || sourceIndex === targetIndex) return;
    setOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <p className="text-xs text-muted-foreground">
        Dùng nút ▲/▼ để sắp xếp đúng thứ tự (có thể kéo-thả bằng chuột như một lựa chọn bổ sung).
      </p>
      <ol className="flex flex-col gap-2" aria-label="Danh sách cần sắp xếp thứ tự">
        {order.map((id, index) => {
          const item = itemsById.get(id);
          if (!item) return null;
          return (
            <li
              key={id}
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, index)}
              className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">{item.label}</span>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Di chuyển "${item.label}" lên trên`}
                  className="flex size-7 items-center justify-center rounded-lg border border-border disabled:opacity-40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === order.length - 1}
                  aria-label={`Di chuyển "${item.label}" xuống dưới`}
                  className="flex size-7 items-center justify-center rounded-lg border border-border disabled:opacity-40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <ArrowDown className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <Button type="button" onClick={() => onSubmit({ orderedIds: order })} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
