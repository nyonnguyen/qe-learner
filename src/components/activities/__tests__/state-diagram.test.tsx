import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { StateDiagramActivityData } from "../state-diagram";
import { StateDiagramActivity } from "../state-diagram";

const activity: StateDiagramActivityData = {
  id: "a1",
  type: "state-diagram",
  title: "[fixture] ATM",
  xp: 30,
  prompt: "[fixture] Xây các chuyển tiếp hợp lệ",
  grading: { mode: "rule", passingScore: 70 },
  states: [
    { id: "idle", label: "Chờ" },
    { id: "card-inserted", label: "Đã cắm thẻ" },
  ],
  correctTransitions: [{ from: "idle", to: "card-inserted" }],
};

describe("StateDiagramActivity", () => {
  it("disables submit until at least one transition is added", () => {
    render(<StateDiagramActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("builds a transition via 2 <select> + Thêm, then submits it (keyboard-operable, no drag)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<StateDiagramActivity activity={activity} onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Từ trạng thái" }), "Chờ");
    await user.selectOptions(screen.getByRole("combobox", { name: "Đến trạng thái" }), "Đã cắm thẻ");
    await user.click(screen.getByRole("button", { name: "Thêm chuyển tiếp" }));

    expect(screen.getByText("Chờ → Đã cắm thẻ")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Nộp bài" }));
    expect(onSubmit).toHaveBeenCalledWith({ transitions: [{ from: "idle", to: "card-inserted" }] });
  });

  it("allows removing a transition before submitting", async () => {
    const user = userEvent.setup();
    render(<StateDiagramActivity activity={activity} onSubmit={vi.fn()} />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Từ trạng thái" }), "Chờ");
    await user.selectOptions(screen.getByRole("combobox", { name: "Đến trạng thái" }), "Đã cắm thẻ");
    await user.click(screen.getByRole("button", { name: "Thêm chuyển tiếp" }));
    await user.click(screen.getByRole("button", { name: "Xoá" }));

    expect(screen.queryByText("Chờ → Đã cắm thẻ")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });
});
