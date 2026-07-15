import { getContentGraph } from "@/lib/content";
import { getRequestLocale } from "@/lib/i18n/server";
import { MapPageClient } from "./map-page-client";

// Bản đồ hành tinh (SVG + Framer Motion) — Phase 1.
// Always renders 6 planet nodes (docs/DESIGN.md §6.5) driven by REAL data:
// content graph structure (`getContentGraph()`, server-only — touches
// `node:fs`, docs/DESIGN.md §17) merged with the real per-module unlock state
// from `GET /api/progress/state` (fetched client-side in `MapPageClient`).
// `locale` (docs/DESIGN.md §51) read from the `qe-locale` cookie so planet
// titles/subtitles render in the user's chosen language.
export default async function MapPage() {
  const locale = await getRequestLocale();
  const planets = getContentGraph(locale);
  return <MapPageClient planets={planets} />;
}
