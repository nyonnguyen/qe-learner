import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import type { PlanetMapNode } from "@/lib/game";
import { PlanetMap } from "../planet-map";

// Mirrors the acceptance criteria from the Phase 1 task: "the planet map
// renders 6 nodes with correct locked/unlocked visual state given mock
// progress data" — this is a pure presentational component test (no fetch,
// no TanStack Query), fed hand-built nodes so it exercises exactly the
// locked/unlocked/coming-soon rendering contract in isolation.
function buildNodes(overrides: Partial<PlanetMapNode>[] = []): PlanetMapNode[] {
  const base: PlanetMapNode[] = [
    { id: "p1", slug: "planet-1", order: 1, title: "Foundation", theme: "foundation", status: "AVAILABLE", clickable: true },
    { id: "p2", slug: "planet-2", order: 2, title: "AI-Powered", theme: "ai-powered", status: "LOCKED", clickable: false },
    { id: "p3", slug: null, order: 3, title: "Hành tinh 3", theme: "coming-soon", status: "COMING_SOON", clickable: false },
    { id: "p4", slug: null, order: 4, title: "Hành tinh 4", theme: "coming-soon", status: "COMING_SOON", clickable: false },
    { id: "p5", slug: null, order: 5, title: "Hành tinh 5", theme: "coming-soon", status: "COMING_SOON", clickable: false },
    { id: "p6", slug: null, order: 6, title: "Hành tinh 6", theme: "coming-soon", status: "COMING_SOON", clickable: false },
  ];
  return base.map((n, i) => ({ ...n, ...overrides[i] }));
}

describe("PlanetMap", () => {
  it("renders exactly 6 planet nodes", () => {
    render(<PlanetMap nodes={buildNodes()} />);
    expect(screen.getAllByTestId("planet-node")).toHaveLength(6);
  });

  it("renders an unlocked/available planet as a real navigable link to /planet/<slug>", () => {
    render(<PlanetMap nodes={buildNodes()} />);
    const link = screen.getByRole("link", { name: /Foundation/ });
    expect(link).toHaveAttribute("href", "/planet/planet-1");
  });

  it("renders a LOCKED planet as non-interactive (no link/button role)", () => {
    render(<PlanetMap nodes={buildNodes()} />);
    expect(screen.queryByRole("link", { name: /AI-Powered/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /AI-Powered/ })).not.toBeInTheDocument();
  });

  it("renders COMING_SOON planets (orders 3-6) dimmed, non-interactive, labeled 'Sắp ra mắt'", () => {
    render(<PlanetMap nodes={buildNodes()} />);
    const comingSoonNodes = screen.getAllByTestId("planet-node").filter((el) => el.dataset.status === "COMING_SOON");
    expect(comingSoonNodes).toHaveLength(4);
    for (const node of comingSoonNodes) {
      expect(node.querySelector("a")).toBeNull();
      expect(node.textContent).toContain("Sắp ra mắt");
    }
  });

  it("marks node status via data-status for every node (locked/available/coming-soon)", () => {
    render(<PlanetMap nodes={buildNodes()} />);
    const nodes = screen.getAllByTestId("planet-node");
    expect(nodes.map((n) => n.dataset.status)).toEqual([
      "AVAILABLE",
      "LOCKED",
      "COMING_SOON",
      "COMING_SOON",
      "COMING_SOON",
      "COMING_SOON",
    ]);
  });

  // docs/DESIGN.md §52.4 — Planet Map score badge.
  it("renders a score badge (reusing ScoreBadge/getScoreTier from §52.1) on a node that has a score", () => {
    render(<PlanetMap nodes={buildNodes([{ score: 90 }])} />);
    expect(screen.getByText("90/100")).toBeInTheDocument();
  });

  it("renders no score badge for a node without a score", () => {
    render(<PlanetMap nodes={buildNodes()} />);
    expect(screen.queryByText(/\/100/)).not.toBeInTheDocument();
  });
});
