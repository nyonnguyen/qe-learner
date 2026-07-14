"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/dictionaries";
import {
  FONT_FAMILY_STORAGE_KEY,
  FONT_SCALE_STORAGE_KEY,
  type FontFamilyChoice,
  type FontScale,
} from "./display-script";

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
 * "Hiển thị" section on `/settings` (docs/DESIGN.md §50.4) — font size (4
 * levels) + font family (default/accessible), persisted to `localStorage`
 * (no Prisma/`User` schema change — a per-device preference) and applied
 * immediately to `document.documentElement` (no reload needed). Mirrors the
 * FOUC-avoidance pattern of `theme-toggle.tsx`/`theme-script.ts`: the same 2
 * attributes are set synchronously by `displayInitScript()` in the root
 * layout's `<head>` before this component ever mounts; the `useEffect` below
 * only re-syncs local component state to match (for the button
 * highlight/`aria-pressed`), it doesn't re-decide the DOM attribute.
 */
export function DisplaySettingsForm() {
  const { t } = useT();
  const [scale, setScale] = useState<FontScale>("md");
  const [family, setFamily] = useState<FontFamilyChoice>("default");

  useEffect(() => {
    try {
      const storedScale = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
      if (storedScale === "sm" || storedScale === "md" || storedScale === "lg" || storedScale === "xl") {
        setScale(storedScale);
      }
      const storedFamily = window.localStorage.getItem(FONT_FAMILY_STORAGE_KEY);
      if (storedFamily === "default" || storedFamily === "accessible") {
        setFamily(storedFamily);
      }
    } catch {
      // localStorage unavailable — keep defaults.
    }
  }, []);

  function applyScale(next: FontScale) {
    setScale(next);
    document.documentElement.setAttribute("data-font-scale", next);
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, next);
    } catch {
      // Ignore — still applied for the current session.
    }
  }

  function applyFamily(next: FontFamilyChoice) {
    setFamily(next);
    document.documentElement.setAttribute("data-font-family", next);
    try {
      window.localStorage.setItem(FONT_FAMILY_STORAGE_KEY, next);
    } catch {
      // Ignore — still applied for the current session.
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-heading text-lg font-semibold">{t("settings.display.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("settings.display.description")}</p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t("settings.display.fontSize")}</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("settings.display.fontSize")}>
          {SCALE_OPTIONS.map((opt) => (
            <Button
              key={opt.value}
              type="button"
              size="sm"
              variant={scale === opt.value ? "default" : "secondary"}
              aria-pressed={scale === opt.value}
              aria-label={t(opt.labelKey)}
              data-testid={`font-scale-${opt.value}`}
              onClick={() => applyScale(opt.value)}
            >
              {opt.glyph}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t("settings.display.fontFamily")}</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("settings.display.fontFamily")}>
          {FAMILY_OPTIONS.map((opt) => (
            <Button
              key={opt.value}
              type="button"
              size="sm"
              variant={family === opt.value ? "default" : "secondary"}
              aria-pressed={family === opt.value}
              className="rounded-full"
              data-testid={`font-family-${opt.value}`}
              onClick={() => applyFamily(opt.value)}
            >
              {t(opt.labelKey)}
            </Button>
          ))}
        </div>
      </div>
    </section>
  );
}
