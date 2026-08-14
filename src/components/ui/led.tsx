import { cn } from "@/lib/utils";

export type LedTone = "off" | "ok" | "live" | "fault" | "power";

const TONES: Record<LedTone, string> = {
  off: "bg-ink-faint/40",
  ok: "bg-ok shadow-[0_0_10px_2px_rgba(34,197,94,0.6)]",
  live: "bg-signal shadow-[0_0_10px_2px_rgba(34,211,238,0.6)]",
  fault: "bg-fault shadow-[0_0_10px_2px_rgba(239,68,68,0.6)]",
  power: "bg-power shadow-[0_0_10px_2px_rgba(245,158,11,0.6)]",
};

/**
 * A status LED (docs/DESIGN.md §60). Colour alone never carries meaning — every
 * use site pairs this with text, and `label` is what a screen reader announces.
 */
export function Led({
  tone,
  label,
  breathe = false,
  className,
}: {
  tone: LedTone;
  label: string;
  breathe?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-block size-2 shrink-0 rounded-full", TONES[tone], breathe && "led-breathe", className)}
      role="img"
      aria-label={label}
    />
  );
}
