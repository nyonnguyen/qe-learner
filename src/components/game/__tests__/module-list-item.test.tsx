import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { ModuleListItem } from "../module-list-item";

// Covers every ProgressStatus value (+ COMING_SOON) per the Phase 1 task's
// explicit test requirement, including the checkpoint-locked "Foundation
// Alert" messaging case (docs/DESIGN.md §6.2 killer feature).
describe("ModuleListItem", () => {
  it("renders LOCKED with the generic 'complete the previous module' message (no checkpoint)", () => {
    render(<ModuleListItem id="m1" order={1} title="Module 1" status="LOCKED" />);
    expect(screen.getByText("Đã khoá")).toBeInTheDocument();
    expect(screen.getByText(/Hoàn thành module trước đó/)).toBeInTheDocument();
    expect(screen.queryByTestId("foundation-alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("renders LOCKED + checkpointGated with the Foundation Alert message", () => {
    render(<ModuleListItem id="m2" order={2} title="Module 2 (AI)" status="LOCKED" checkpointGated />);
    expect(screen.getByTestId("foundation-alert")).toHaveTextContent(
      "Cần vượt qua Checkpoint nền tảng trước khi mở module này."
    );
  });

  it("links the Foundation Alert to /checkpoint/[checkpointId] when a checkpointId is given", () => {
    render(
      <ModuleListItem
        id="m2b"
        order={2}
        title="Module 2b (AI)"
        status="LOCKED"
        checkpointGated
        checkpointId="cp-foundation-1"
      />
    );
    expect(screen.getByRole("link", { name: "Làm checkpoint ngay" })).toHaveAttribute(
      "href",
      "/checkpoint/cp-foundation-1"
    );
  });

  it("renders AVAILABLE as a navigable link with the right status label", () => {
    render(<ModuleListItem id="m3" order={3} title="Module 3" status="AVAILABLE" />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/module/m3");
    expect(screen.getByText("Có thể học")).toBeInTheDocument();
  });

  it("renders IN_PROGRESS as navigable with the right label", () => {
    render(<ModuleListItem id="m4" order={4} title="Module 4" status="IN_PROGRESS" />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/module/m4");
    expect(screen.getByText("Đang học")).toBeInTheDocument();
  });

  it("renders COMPLETED as navigable with the right label", () => {
    render(<ModuleListItem id="m5" order={5} title="Module 5" status="COMPLETED" />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/module/m5");
    expect(screen.getByText("Hoàn thành")).toBeInTheDocument();
  });

  it("renders COMING_SOON as non-interactive with the right label", () => {
    render(<ModuleListItem id="m6" order={6} title="Module 6" status="COMING_SOON" />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Sắp ra mắt")).toBeInTheDocument();
  });
});
