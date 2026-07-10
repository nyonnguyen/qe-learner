import { getContentGraph } from "@/lib/content";
import { MapPageClient } from "./map-page-client";

// Bản đồ hành tinh (SVG + Framer Motion) — Phase 1.
// Always renders 6 planet nodes (docs/DESIGN.md §6.5) driven by REAL data:
// content graph structure (`getContentGraph()`, server-only — touches
// `node:fs`, docs/DESIGN.md §17) merged with the real per-module unlock state
// from `GET /api/progress/state` (fetched client-side in `MapPageClient`).
export default function MapPage() {
  const planets = getContentGraph();
  return <MapPageClient planets={planets} />;
}
