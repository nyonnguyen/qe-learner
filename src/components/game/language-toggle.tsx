"use client";

import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/context";

/** Nav-bar quick toggle vi↔en, mirroring `ThemeToggle`'s pattern (docs/DESIGN.md
 * §50.3). Fuller control lives on `/settings` (`LanguageSettingsForm`), same
 * shared `LanguageProvider` context/localStorage key. */
export function LanguageToggle() {
  const { locale, setLocale } = useT();
  const isVi = locale === "vi";

  function toggle() {
    setLocale(isVi ? "en" : "vi");
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isVi ? "Switch to English" : "Chuyển sang tiếng Việt"}
      onClick={toggle}
    >
      <span aria-hidden className="text-xs font-semibold">
        {isVi ? "EN" : "VI"}
      </span>
    </Button>
  );
}
