"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Rocket, GraduationCap } from "lucide-react";

import { cn } from "@/lib/utils";

export type TrackChoice = "A" | "B";

const TRACKS: {
  value: TrackChoice;
  title: string;
  tagline: string;
  description: string;
  icon: typeof Rocket;
}[] = [
  {
    value: "A",
    title: "Track A — AI-Powered",
    tagline: "Thực chiến với AI ngay",
    description:
      "Dành cho người cần làm việc với AI ngay bây giờ: prompting, sinh test case, audit bằng AI... Vẫn phải vượt Checkpoint nền tảng để không bị AI \"dắt mũi\".",
    icon: Rocket,
  },
  {
    value: "B",
    title: "Track B — Foundation",
    tagline: "Nền tảng vững chắc trước",
    description:
      "Dành cho người muốn xây tư duy và kỹ năng kiểm thử cổ điển thật vững trước khi thực chiến với AI.",
    icon: GraduationCap,
  },
];

export interface TrackPickerProps {
  initialTrack?: TrackChoice | null;
  /** "onboarding" redirects to /map after saving; "settings" just confirms
   * inline — the choice is a display-order preference changeable anytime
   * (docs/DESIGN.md §6.2 — track NEVER gates content). */
  mode?: "onboarding" | "settings";
}

export function TrackPicker({ initialTrack = null, mode = "onboarding" }: TrackPickerProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [selected, setSelected] = useState<TrackChoice | null>(initialTrack);
  const [pending, setPending] = useState<TrackChoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function choose(track: TrackChoice) {
    setPending(track);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch("/api/user/track", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track }),
      });
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }
      setSelected(track);
      if (mode === "onboarding") {
        router.push("/map");
      } else {
        setSaved(true);
      }
    } catch {
      setError("Không lưu được lựa chọn. Vui lòng thử lại.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {TRACKS.map((track) => {
          const Icon = track.icon;
          const isSelected = selected === track.value;
          return (
            <motion.button
              key={track.value}
              type="button"
              onClick={() => choose(track.value)}
              disabled={pending !== null}
              aria-pressed={isSelected}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
              className={cn(
                "flex flex-col items-start gap-2 rounded-2xl border p-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isSelected ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40",
                pending !== null && "opacity-70"
              )}
            >
              <Icon className="size-6 text-primary" aria-hidden />
              <span className="font-heading text-base font-semibold">{track.title}</span>
              <span className="text-sm font-medium text-muted-foreground">{track.tagline}</span>
              <span className="text-sm text-muted-foreground">{track.description}</span>
              {pending === track.value ? (
                <span className="text-xs text-muted-foreground">Đang lưu…</span>
              ) : null}
            </motion.button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Đây chỉ là gợi ý thứ tự học — bạn có thể đổi track bất kỳ lúc nào trong Cài đặt, không ảnh hưởng nội dung đã mở khoá.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
          Đã lưu lựa chọn track.
        </p>
      ) : null}
    </div>
  );
}
