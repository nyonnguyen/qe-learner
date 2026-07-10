import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import type { BadgeCollectionItem } from "@/lib/game";
import { BadgeGrid } from "../badge-grid";

describe("BadgeGrid", () => {
  it("shows a fallback message when there are no badges at all", () => {
    render(<BadgeGrid badges={[]} />);
    expect(screen.getByText("Chưa có huy hiệu nào trong hệ thống.")).toBeInTheDocument();
  });

  it("renders an earned badge tô màu ('Đã đạt', not dimmed)", () => {
    const badges: BadgeCollectionItem[] = [
      { id: "b1", name: "Badge One", icon: "🥇", description: "d", earned: true },
    ];
    render(<BadgeGrid badges={badges} />);

    const card = screen.getByTestId("badge-card");
    expect(card).toHaveAttribute("data-earned", "true");
    expect(card).toHaveTextContent("Đã đạt");
    expect(card.className).not.toContain("grayscale");
  });

  it("renders a not-yet-earned badge mờ/xám ('Chưa đạt', dimmed)", () => {
    const badges: BadgeCollectionItem[] = [
      { id: "b2", name: "Badge Two", icon: "🥈", description: "d", earned: false },
    ];
    render(<BadgeGrid badges={badges} />);

    const card = screen.getByTestId("badge-card");
    expect(card).toHaveAttribute("data-earned", "false");
    expect(card).toHaveTextContent("Chưa đạt");
    expect(card.className).toContain("grayscale");
  });

  it("renders both earned and locked badges together", () => {
    const badges: BadgeCollectionItem[] = [
      { id: "b1", name: "Badge One", icon: "🥇", description: "d", earned: true },
      { id: "b2", name: "Badge Two", icon: "🥈", description: "d", earned: false },
    ];
    render(<BadgeGrid badges={badges} />);

    expect(screen.getAllByTestId("badge-card")).toHaveLength(2);
    expect(screen.getByText("Badge One")).toBeInTheDocument();
    expect(screen.getByText("Badge Two")).toBeInTheDocument();
  });
});
