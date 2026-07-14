"use client";

import Link from "next/link";

import { useT } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/dictionaries";

// /help — self-serve Help/FAQ page (docs/DESIGN.md §50.2). First page in the
// app to be fully bilingual (every string below goes through `useT()`) — a
// deliberate testbed for the new i18n layer (§50.3) ahead of translating any
// further UI. Static TS data (not the Zod content-schema pipeline): this is
// UI copy, not graded learning content.
const STATUS_ITEMS: { titleKey: TranslationKey; descKey: TranslationKey }[] = [
  { titleKey: "help.howItWorks.lockedTitle", descKey: "help.howItWorks.lockedDesc" },
  { titleKey: "help.howItWorks.availableTitle", descKey: "help.howItWorks.availableDesc" },
  { titleKey: "help.howItWorks.completedTitle", descKey: "help.howItWorks.completedDesc" },
];

const OVERVIEW_PLANETS: TranslationKey[] = [
  "help.overview.planet1",
  "help.overview.planet2",
  "help.overview.planet3",
  "help.overview.planet4",
  "help.overview.planet5",
  "help.overview.planet6",
];

const OVERVIEW_DLC: TranslationKey[] = ["help.overview.dlc1", "help.overview.dlc2", "help.overview.dlc3"];

const FAQ_ITEMS: { qKey: TranslationKey; aKey: TranslationKey }[] = [
  { qKey: "help.faq.q1", aKey: "help.faq.a1" },
  { qKey: "help.faq.q2", aKey: "help.faq.a2" },
  { qKey: "help.faq.q3", aKey: "help.faq.a3" },
  { qKey: "help.faq.q4", aKey: "help.faq.a4" },
  { qKey: "help.faq.q5", aKey: "help.faq.a5" },
  { qKey: "help.faq.q6", aKey: "help.faq.a6" },
];

const TIP_ITEMS: TranslationKey[] = ["help.tips.item1", "help.tips.item2", "help.tips.item3"];

export default function HelpPage() {
  const { t } = useT();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <Link href="/map" className="w-fit text-sm text-muted-foreground hover:text-foreground">
        ← {t("nav.map")}
      </Link>

      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-2xl font-semibold sm:text-3xl">{t("help.title")}</h1>
        <p className="text-muted-foreground">{t("help.subtitle")}</p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">{t("help.howItWorks.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("help.howItWorks.intro")}</p>
        <ul className="flex flex-col gap-3">
          {STATUS_ITEMS.map((item) => (
            <li key={item.titleKey} className="rounded-xl border border-border bg-card p-4">
              <p className="font-medium">{t(item.titleKey)}</p>
              <p className="text-sm text-muted-foreground">{t(item.descKey)}</p>
            </li>
          ))}
          <li className="rounded-xl border border-border bg-card p-4">
            <p className="font-medium">{t("help.howItWorks.checkpointTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("help.howItWorks.checkpointDesc")}</p>
          </li>
        </ul>
        <p className="text-sm text-muted-foreground">{t("help.howItWorks.note")}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">{t("help.overview.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("help.overview.intro")}</p>
        <ul className="flex flex-col gap-2 text-sm">
          {OVERVIEW_PLANETS.map((key) => (
            <li key={key} className="rounded-lg border border-border bg-card p-3">
              {t(key)}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">{t("help.overview.dlcIntro")}</p>
        <ul className="flex flex-col gap-2 text-sm">
          {OVERVIEW_DLC.map((key) => (
            <li key={key} className="rounded-lg border border-border bg-card p-3">
              {t(key)}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">{t("help.faq.title")}</h2>
        <ul className="flex flex-col gap-3">
          {FAQ_ITEMS.map((item) => (
            <li key={item.qKey} className="rounded-xl border border-border bg-card p-4">
              <p className="font-medium">{t(item.qKey)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t(item.aKey)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">{t("help.tips.title")}</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground">
          {TIP_ITEMS.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
