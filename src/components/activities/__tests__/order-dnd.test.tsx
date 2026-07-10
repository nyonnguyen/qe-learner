import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { OrderDndActivityData } from "../order-dnd";
import { OrderDndActivity } from "../order-dnd";

const activity: OrderDndActivityData = {
  id: "a1",
  type: "order-dnd",
  title: "[fixture] Order",
  xp: 30,
  prompt: "[fixture] Sắp xếp đúng thứ tự",
  grading: { mode: "rule", passingScore: 70 },
  items: [
    { id: "s1", label: "Bước 1" },
    { id: "s2", label: "Bước 2" },
  ],
};

describe("OrderDndActivity", () => {
  it("renders items initially in an order different from the declared (correct) order", () => {
    render(<OrderDndActivity activity={activity} onSubmit={vi.fn()} />);
    const listItems = screen.getAllByRole("listitem");
    expect(listItems[0]).toHaveTextContent("Bước 2");
    expect(listItems[1]).toHaveTextContent("Bước 1");
  });

  it("reorders items via the ▲/▼ buttons ONLY (no mouse drag needed) and submits the corrected order", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<OrderDndActivity activity={activity} onSubmit={onSubmit} />);

    // Initial order is [s2, s1]; move "Bước 1" up once to fix it to [s1, s2].
    await user.click(screen.getByRole("button", { name: /Di chuyển "Bước 1" lên trên/ }));

    const listItems = screen.getAllByRole("listitem");
    expect(listItems[0]).toHaveTextContent("Bước 1");
    expect(listItems[1]).toHaveTextContent("Bước 2");

    await user.click(screen.getByRole("button", { name: "Nộp bài" }));
    expect(onSubmit).toHaveBeenCalledWith({ orderedIds: ["s1", "s2"] });
  });

  it("disables the up-button on the first item and the down-button on the last item", () => {
    render(<OrderDndActivity activity={activity} onSubmit={vi.fn()} />);
    // Initial order [s2, s1]: first item is "Bước 2", last is "Bước 1".
    expect(screen.getByRole("button", { name: /Di chuyển "Bước 2" lên trên/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Di chuyển "Bước 1" xuống dưới/ })).toBeDisabled();
  });

  it("is fully operable via keyboard (Tab to the move button, Enter to activate)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<OrderDndActivity activity={activity} onSubmit={onSubmit} />);

    // Tab order: up(item0) -> down(item0) -> up(item1) -> down(item1) -> submit.
    await user.tab(); // up button of "Bước 2" (disabled, but still focusable-skip is fine either way)
    await user.tab(); // down button of "Bước 2"
    await user.keyboard("{Enter}"); // move "Bước 2" down -> order becomes [s1, s2]

    await user.click(screen.getByRole("button", { name: "Nộp bài" }));
    expect(onSubmit).toHaveBeenCalledWith({ orderedIds: ["s1", "s2"] });
  });
});
