"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";

import type { PlanetMapNode } from "@/lib/game";
import { Led } from "@/components/ui/led";
import { getPlanetAccentVar } from "./planet-theme";
import { STATUS_BADGE_CLASS, STATUS_LABEL_VI, STATUS_LED_TONE } from "./status-labels";
import { ScoreBadge } from "./score-badge";

// Fixed constellation layout for exactly 6 nodes (top%, left%), loosely
// zig-zagging left-to-right/bottom-to-top so an SVG path drawn through them
// in order reads as a "route" across the map — matches docs/DESIGN.md §6.5
// ("bản đồ = các node hành tinh nối bằng đường quỹ đạo").
//
// This layout is deliberately UNCHANGED by the §60 board re-theme: the theme
// changed, the constellation did not. Only the surface under it (etched board
// grid instead of a starfield), the route (copper traces that carry current once
// a planet is finished) and the node chrome were re-skinned.
const NODE_POSITIONS: { top: number; left: number }[] = [
  { top: 78, left: 10 },
  { top: 55, left: 26 },
  { top: 70, left: 45 },
  { top: 38, left: 58 },
  { top: 58, left: 76 },
  { top: 22, left: 90 },
];

function positionFor(order: number) {
  return NODE_POSITIONS[(order - 1) % NODE_POSITIONS.length];
}

interface PlanetMapProps {
  nodes: PlanetMapNode[];
}

export function PlanetMap({ nodes }: PlanetMapProps) {
  const shouldReduceMotion = useReducedMotion();

  // One path per hop instead of a single polyline, so a hop can be energised on
  // its own: finishing a planet makes the trace to the next one carry current.
  const segments = nodes.slice(0, -1).map((node, index) => {
    const from = positionFor(node.order);
    const to = positionFor(nodes[index + 1].order);
    return {
      key: `${node.id}-${nodes[index + 1].id}`,
      d: `M ${from.left} ${from.top} L ${to.left} ${to.top}`,
      energised: node.status === "COMPLETED",
    };
  });

  return (
    // Below `sm` there's no room for 6 absolutely-positioned circles + labels
    // spread across a 16:10 box — on a ~390px phone the labels collided and
    // spilled past the box edge. Same 6 nodes, same DOM (no duplication —
    // that would double up accessible names for AT users and for
    // `getByRole`/`getByTestId` in tests, since jsdom doesn't apply real CSS
    // breakpoints), just responsive classes: a plain stacked list of rows in
    // normal flow on phones, the original absolute constellation from `sm:`
    // up where there's actually enough width for it.
    <div
      className="panel relative flex w-full flex-col gap-2 overflow-hidden p-3 sm:aspect-[16/10] sm:flex-none sm:gap-0 sm:p-0"
      role="group"
      aria-label="Bản đồ 6 hành tinh"
    >
      {/* Etched board substrate: a 24px grid plus a faint signal bloom in the
          corner the route climbs toward. Decorative only. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(ellipse 60% 60% at 90% 15%, rgba(34, 211, 238, 0.1), transparent),
            linear-gradient(rgba(30, 47, 74, 0.45) 1px, transparent 1px),
            linear-gradient(90deg, rgba(30, 47, 74, 0.45) 1px, transparent 1px)`,
          backgroundSize: "100% 100%, 24px 24px, 24px 24px",
        }}
      />

      {/* Orbital route — copper traces between consecutive planets, drawn for the
          16:10 constellation layout only; stretching it over the mobile list's
          auto height would distort it into a diagonal mess through the rows. */}
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden h-full w-full sm:block"
        viewBox="0 0 100 62.5"
        preserveAspectRatio="none"
      >
        {segments.map((segment) => (
          <g key={segment.key}>
            <path
              d={segment.d}
              fill="none"
              stroke="var(--color-copper-dim)"
              strokeWidth={2}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            {/* Current flowing toward the next planet, but only once this one is
                COMPLETED — the animation is a status readout, not decoration.
                `trace-flow` is disabled by the prefers-reduced-motion block in
                globals.css; the copper line underneath still shows the route. */}
            {segment.energised ? (
              <path
                className="trace-flow"
                d={segment.d}
                fill="none"
                stroke="var(--color-signal)"
                strokeWidth={2}
                strokeLinecap="round"
                opacity={0.95}
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
          </g>
        ))}
      </svg>

      {nodes.map((node, index) => {
        const pos = positionFor(node.order);
        const accent = getPlanetAccentVar(node.theme, node.order);
        const isDimmed = node.status === "COMING_SOON" || node.status === "LOCKED";

        const inner = (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={shouldReduceMotion ? { duration: 0 } : { delay: index * 0.08, duration: 0.4, ease: "easeOut" }}
            whileHover={node.clickable && !shouldReduceMotion ? { scale: 1.1 } : undefined}
            whileTap={node.clickable && !shouldReduceMotion ? { scale: 0.97 } : undefined}
            className="relative z-10 flex flex-row items-center gap-3 rounded-xl border border-hairline bg-panel/80 p-2.5 sm:flex-col sm:gap-1.5 sm:border-0 sm:bg-transparent sm:p-0"
          >
            <span className="relative shrink-0">
              <span
                className="flex size-12 items-center justify-center rounded-full font-mono text-sm font-semibold text-board ring-1 ring-inset ring-board/30 sm:size-14 md:size-16"
                style={
                  {
                    background: isDimmed ? "var(--planet-coming-soon)" : accent,
                    // Two-stop glow: a tight ring so the node has an edge against
                    // the board, plus a wide bloom so it reads as emitting light.
                    boxShadow: isDimmed
                      ? "none"
                      : `0 0 0 4px color-mix(in oklch, ${accent} 18%, transparent), 0 0 34px 6px color-mix(in oklch, ${accent} 45%, transparent)`,
                    opacity: isDimmed ? 0.5 : 1,
                  } as CSSProperties
                }
              >
                {node.order}
              </span>
              {node.score !== undefined ? (
                <ScoreBadge
                  percent={node.score}
                  className="absolute -right-1 -bottom-1 gap-0 rounded-full px-1 py-0 text-[0.6rem] leading-4 ring-2 ring-board [&_svg]:size-2.5"
                />
              ) : null}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none sm:items-center sm:gap-1.5">
              <span className="flex items-center gap-1.5 sm:justify-center">
                <Led
                  tone={STATUS_LED_TONE[node.status]}
                  breathe={node.status === "IN_PROGRESS"}
                  label={STATUS_LABEL_VI[node.status]}
                />
                <span className="silkscreen">HT-{String(node.order).padStart(2, "0")}</span>
              </span>
              <span
                className={`text-sm font-medium sm:max-w-24 sm:text-center sm:text-xs ${isDimmed ? "text-ink-faint" : "text-ink"}`}
              >
                {node.title}
              </span>
              <span
                className={`w-fit rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${STATUS_BADGE_CLASS[node.status]}`}
              >
                {STATUS_LABEL_VI[node.status]}
              </span>
            </div>
          </motion.div>
        );

        return (
          <div
            key={node.id}
            data-testid="planet-node"
            data-order={node.order}
            data-status={node.status}
            data-slug={node.slug ?? ""}
            className="w-full sm:absolute sm:w-auto sm:-translate-x-1/2 sm:-translate-y-1/2"
            style={{ top: `${pos.top}%`, left: `${pos.left}%` }}
          >
            {node.clickable && node.slug ? (
              <Link
                href={`/planet/${node.slug}`}
                className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-board sm:rounded-full"
                aria-label={`Hành tinh ${node.order}: ${node.title} — ${STATUS_LABEL_VI[node.status]}`}
              >
                {inner}
              </Link>
            ) : (
              <div
                aria-label={`Hành tinh ${node.order}: ${node.title} — ${STATUS_LABEL_VI[node.status]}`}
                aria-disabled="true"
                className="cursor-not-allowed select-none"
              >
                {inner}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
