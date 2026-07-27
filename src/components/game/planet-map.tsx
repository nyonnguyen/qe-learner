"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";

import type { PlanetMapNode } from "@/lib/game";
import { getPlanetAccentVar } from "./planet-theme";
import { STATUS_LABEL_VI } from "./status-labels";
import { Starfield } from "./starfield";
import { ScoreBadge } from "./score-badge";

// Fixed constellation layout for exactly 6 nodes (top%, left%), loosely
// zig-zagging left-to-right/bottom-to-top so an SVG path drawn through them
// in order reads as a "route" across the map — matches docs/DESIGN.md §6.5
// ("bản đồ = các node hành tinh nối bằng đường quỹ đạo").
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
  const pathPoints = nodes.map((n) => positionFor(n.order));
  const pathD = pathPoints
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.left} ${p.top}`)
    .join(" ");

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
      className="relative flex w-full flex-col gap-2 overflow-hidden rounded-3xl border border-border p-3 sm:aspect-[16/10] sm:flex-none sm:gap-0 sm:p-0"
      role="group"
      aria-label="Bản đồ 6 hành tinh"
    >
      <Starfield />

      {/* Orbital connecting path — purely decorative, drawn for the 16:10
          constellation layout only; stretching it over the mobile list's
          auto height would distort it into a diagonal mess through the
          rows. */}
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden h-full w-full sm:block"
        viewBox="0 0 100 62.5"
        preserveAspectRatio="none"
      >
        <path
          d={pathD}
          fill="none"
          stroke="color-mix(in oklch, var(--foreground) 25%, transparent)"
          strokeWidth={0.4}
          strokeDasharray="1.5 1.5"
          vectorEffect="non-scaling-stroke"
        />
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
            className="relative z-10 flex flex-row items-center gap-3 rounded-xl border border-border bg-card/80 p-2.5 sm:flex-col sm:gap-1.5 sm:border-0 sm:bg-transparent sm:p-0"
          >
            <span className="relative shrink-0">
              <span
                className="flex size-12 items-center justify-center rounded-full text-sm font-semibold text-white sm:size-14 md:size-16"
                style={
                  {
                    background: isDimmed ? "var(--planet-coming-soon)" : accent,
                    boxShadow: isDimmed ? "none" : `0 0 24px 4px color-mix(in oklch, ${accent} 55%, transparent)`,
                    opacity: isDimmed ? 0.45 : 1,
                  } as CSSProperties
                }
              >
                {node.order}
              </span>
              {node.score !== undefined ? (
                <ScoreBadge
                  percent={node.score}
                  className="absolute -right-1 -bottom-1 gap-0 rounded-full px-1 py-0 text-[0.6rem] leading-4 ring-2 ring-background [&_svg]:size-2.5"
                />
              ) : null}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none sm:items-center sm:gap-1.5">
              <span
                className={`text-sm font-medium sm:max-w-24 sm:text-center sm:text-xs ${isDimmed ? "text-muted-foreground" : "text-foreground"}`}
              >
                {node.title}
              </span>
              <span className="w-fit rounded-full bg-background/80 px-2 py-0.5 text-[0.65rem] font-medium text-muted-foreground ring-1 ring-border">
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
                className="block rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:rounded-full"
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
