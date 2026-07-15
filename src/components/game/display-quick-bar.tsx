"use client";

import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/dictionaries";
import type { FontFamilyChoice, FontScale } from "./display-script";
import { useDisplayPrefs } from "./use-display-prefs";

const SCALE_OPTIONS: { value: FontScale; glyph: string; labelKey: TranslationKey }[] = [
  { value: "sm", glyph: "A-", labelKey: "settings.display.sizeSm" },
  { value: "md", glyph: "A", labelKey: "settings.display.sizeMd" },
  { value: "lg", glyph: "A+", labelKey: "settings.display.sizeLg" },
  { value: "xl", glyph: "A++", labelKey: "settings.display.sizeXl" },
];

const FAMILY_OPTIONS: { value: FontFamilyChoice; labelKey: TranslationKey }[] = [
  { value: "default", labelKey: "settings.display.familyDefault" },
  { value: "accessible", labelKey: "settings.display.familyAccessible" },
];

/**
 * Persistent bottom status bar (docs/DESIGN.md §50.6) — quick font
 * size/family controls available on every `(game)` page, no trip to
 * `/settings` needed. Applies immediately via `useDisplayPrefs()` (same
 * localStorage-backed logic previously only exposed on the Settings page).
 * Fixed to the viewport bottom; `GameLayout` adds matching `pb-*` to `<main>`
 * so page content never sits underneath it.
 */
export function DisplayQuickBar() {
  const { t } = useT();
  const { scale, setScale, family, setFamily } = useDisplayPrefs();

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-border bg-background/95 px-4 py-2 text-sm backdrop-blur sm:justify-start sm:px-8"
      role="toolbar"
      aria-label={t("settings.display.title")}
    >
      <div className="flex items-center gap-2" role="group" aria-label={t("settings.display.fontSize")}>
        <span className="text-xs font-medium text-muted-foreground">{t("settings.display.fontSize")}</span>
        {SCALE_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            type="button"
            size="sm"
            variant={scale === opt.value ? "default" : "secondary"}
            aria-pressed={scale === opt.value}
            aria-label={t(opt.labelKey)}
            data-testid={`quickbar-font-scale-${opt.value}`}
            onClick={() => setScale(opt.value)}
          >
            {opt.glyph}
          </Button>
        ))}
      </div>

      <div className="flex items-center gap-2" role="group" aria-label={t("settings.display.fontFamily")}>
        <span className="text-xs font-medium text-muted-foreground">{t("settings.display.fontFamily")}</span>
        {FAMILY_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            type="button"
            size="sm"
            variant={family === opt.value ? "default" : "secondary"}
            aria-pressed={family === opt.value}
            className="rounded-full"
            data-testid={`quickbar-font-family-${opt.value}`}
            onClick={() => setFamily(opt.value)}
          >
            {t(opt.labelKey)}
          </Button>
        ))}
      </div>
    </div>
  );
}
