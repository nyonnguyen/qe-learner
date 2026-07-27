"use client";

import { useState } from "react";
import { Smile } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Basic emoji picker (docs/DESIGN.md §59.5) — a static unicode list, no emoji
// library and no `:shortcode:` parsing. Typing an emoji straight into the box
// works too (Postgres `@db.Text` is UTF-8), so this is purely a convenience for
// people without an OS picker at hand.
const EMOJIS = [
  "😀", "😄", "😁", "😅", "😂", "🙂", "😉", "😊",
  "😍", "🤔", "🤨", "😐", "😴", "😢", "😱", "😡",
  "👍", "👎", "👏", "🙌", "🙏", "💪", "🤝", "👀",
  "🔥", "✨", "🎉", "🚀", "💡", "⚡", "✅", "❌",
  "⚠️", "🐛", "🧪", "🔍", "📌", "📈", "📉", "📝",
  "💬", "❤️", "💯", "🤖", "☕", "🍀", "⏰", "🎯",
];

export function EmojiPicker({ onSelect, className }: { onSelect: (emoji: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("relative", className)}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Chèn emoji"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Smile className="size-4" aria-hidden />
      </Button>
      {open ? (
        <div
          role="group"
          aria-label="Bảng emoji"
          className="absolute bottom-full left-0 z-30 mb-2 grid w-64 grid-cols-8 gap-1 rounded-lg border border-border bg-popover p-2 shadow-lg"
        >
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`Emoji ${emoji}`}
              className="rounded p-1 text-lg leading-none transition hover:bg-accent"
              onClick={() => {
                onSelect(emoji);
                setOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
