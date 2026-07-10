import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { BvaBoundaryActivityData } from "../bva-boundary";
import { BvaBoundaryActivity } from "../bva-boundary";

const activity: BvaBoundaryActivityData = {
  id: "a1",
  type: "bva-boundary",
  title: "[fixture] BVA",
  xp: 30,
  prompt: "[fixture] Phân loại từng giá trị biên",
  grading: { mode: "rule", passingScore: 70 },
  fieldLabel: "[fixture] Tuổi",
  min: 18,
  max: 60,
  boundaryPoints: [
    { id: "min", label: "min", value: 18, valid: true },
    { id: "min-1", label: "min-1", value: 17, valid: false },
  ],
};

describe("BvaBoundaryActivity", () => {
  it("renders a native radiogroup (fieldset+legend) per boundary point — fully keyboard-operable", () => {
    render(<BvaBoundaryActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("group", { name: /min \(18\)/ })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /min-1 \(17\)/ })).toBeInTheDocument();
  });

  it("disables submit until every point is classified", async () => {
    const user = userEvent.setup();
    render(<BvaBoundaryActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    const minGroup = screen.getByRole("group", { name: /min \(18\)/ });
    await user.click(within(minGroup).getByLabelText("Hợp lệ"));
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits classifications via native radio inputs, operable by keyboard only (Tab + Space + arrow keys)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<BvaBoundaryActivity activity={activity} onSubmit={onSubmit} />);

    // Native radiogroup semantics (grouped by `name`): Tab lands on exactly
    // one radio per group (the first, since none is checked yet); Space
    // selects it; arrow keys move AND select within the same group.
    await user.tab(); // "Hợp lệ" radio for "min" (first stop of that group)
    await user.keyboard(" "); // selects "Hợp lệ" for "min"

    await user.tab(); // group "min-1" now has a selection? no — still lands on first radio
    await user.keyboard("{ArrowDown}"); // moves to + selects "Không hợp lệ" for "min-1"

    await user.tab(); // submit button
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith({
      classifications: expect.arrayContaining([
        { pointId: "min", markedValid: true },
        { pointId: "min-1", markedValid: false },
      ]),
    });
  });
});
