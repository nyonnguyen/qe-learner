import { auth } from "@/lib/auth";
import { getContentGraph } from "@/lib/content";
import { getProgressStateForUser } from "@/lib/api/progress-state-server";
import { getRequestLocale } from "@/lib/i18n/server";
import { MapPageClient } from "./map-page-client";

// Bản đồ hành tinh (SVG + Framer Motion) — Phase 1.
// Always renders 6 planet nodes (docs/DESIGN.md §6.5) driven by REAL data:
// content graph structure (`getContentGraph()`, server-only — touches
// `node:fs`, docs/DESIGN.md §17) merged with the real per-module unlock state
// from `GET /api/progress/state`.
// `locale` (docs/DESIGN.md §51) read from the `qe-locale` cookie so planet
// titles/subtitles render in the user's chosen language.
//
// §55.3: also computes progress state HERE (server-side, in parallel with
// `getContentGraph()` via `Promise.all`) and passes it down as
// `initialProgressState` so `MapPageClient` doesn't have to wait for a
// separate client-side fetch after hydration (the old 2-tier waterfall).
// Middleware already guarantees a session for every route under `(game)`, so
// `userId` is expected to always be set here — the `null` fallback is a
// defensive no-op (client falls back to its own fetch, same as before this
// change), not the primary enforcement mechanism.
export default async function MapPage() {
  const locale = await getRequestLocale();
  const session = await auth();
  const userId = session?.user?.id;

  const [planets, initialProgressState] = await Promise.all([
    getContentGraph(locale),
    userId ? getProgressStateForUser(userId) : Promise.resolve(null),
  ]);

  return <MapPageClient planets={planets} initialProgressState={initialProgressState} />;
}
