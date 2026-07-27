"use client";

import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/context";

const LOCALE_OPTIONS: { value: Locale; labelKey: "settings.language.vi" | "settings.language.en" }[] = [
  { value: "vi", labelKey: "settings.language.vi" },
  { value: "en", labelKey: "settings.language.en" },
];

/** "Ngôn ngữ" section on `/settings` (docs/DESIGN.md §50.4) — 2 pills sharing
 * the exact same `LanguageProvider` context/localStorage key as the nav-bar
 * `LanguageToggle`, so picking a language here or there always stays in
 * sync. */
export function LanguageSettingsForm() {
  const { t, locale, setLocale } = useT();

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="font-heading text-lg font-semibold">{t("settings.language.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("settings.language.description")}</p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("settings.language.title")}>
        {LOCALE_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            type="button"
            size="sm"
            variant={locale === opt.value ? "default" : "secondary"}
            aria-pressed={locale === opt.value}
            className="rounded-full"
            data-testid={`language-${opt.value}`}
            onClick={() => setLocale(opt.value)}
          >
            {t(opt.labelKey)}
          </Button>
        ))}
      </div>
    </section>
  );
}
