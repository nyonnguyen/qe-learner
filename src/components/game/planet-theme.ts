// Planet accent color lookup — UI-only concern (kept out of `src/lib/game`,
// which is pure business logic per docs/DESIGN.md §6).
//
// ASSUMPTION (flagged for QA/PM): the Phase 1 content available today
// (`src/content/__fixtures__/dev-content-graph.ts`) sets `theme: "fixture"`
// on every planet — a real distinct-per-planet value only exists once
// `qe-content` authors real curriculum (Phase 2+). DESIGN.md §9 asks for "1
// tông màu" (one accent) PER PLANET, so this helper indexes the 6-color
// palette primarily by a known theme-name -> color mapping (for when real
// content ships meaningful theme values matching the roadmap's planet names),
// falling back to the planet's `order` (always 1..6, always distinct) so
// visual distinctness holds even against today's fixture data where every
// `theme` string is identical.
const KNOWN_THEME_ORDER: Record<string, number> = {
  foundation: 1,
  "ai-powered": 2,
  advanced: 3,
  architecture: 4,
  "ai-transformation": 5,
  leadership: 6,
};

export function getPlanetAccentIndex(theme: string, order: number): number {
  const known = KNOWN_THEME_ORDER[theme.toLowerCase()];
  if (known) return known;
  return ((Math.max(1, order) - 1) % 6) + 1;
}

export function getPlanetAccentVar(theme: string, order: number): string {
  return `var(--planet-accent-${getPlanetAccentIndex(theme, order)})`;
}
