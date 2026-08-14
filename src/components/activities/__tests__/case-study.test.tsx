import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { CaseStudyActivityData } from "../case-study";
import { CaseStudyActivity } from "../case-study";

const activity: CaseStudyActivityData = {
  id: "a1",
  type: "case-study",
  title: "[fixture] Case study",
  xp: 30,
  prompt: "[fixture] Phân loại từng phát biểu",
  grading: { mode: "rule", passingScore: 70 },
  scenario: { source: "inline", value: "[fixture] Kịch bản mẫu" },
  issues: [
    { id: "s1", text: "Phát biểu 1", isConflict: true },
    { id: "s2", text: "Phát biểu 2", isConflict: false },
  ],
};

describe("CaseStudyActivity", () => {
  it("renders the scenario text and a native radiogroup (fieldset+legend) per issue — fully keyboard-operable", () => {
    render(<CaseStudyActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByText("[fixture] Kịch bản mẫu")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Phát biểu 1" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Phát biểu 2" })).toBeInTheDocument();
  });

  it("disables submit until every issue is classified", async () => {
    const user = userEvent.setup();
    render(<CaseStudyActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    const group1 = screen.getByRole("group", { name: "Phát biểu 1" });
    await user.click(within(group1).getByLabelText("Mâu thuẫn"));
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits classifications via native radio inputs, operable by keyboard only (focus + Space), after a review step", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<CaseStudyActivity activity={activity} onSubmit={onSubmit} />);

    // Classification options are shuffled per issue (docs/DESIGN.md §52.2) —
    // find by accessible label, not tab-position/DOM order.
    const group1 = screen.getByRole("group", { name: "Phát biểu 1" });
    within(group1).getByLabelText("Mâu thuẫn").focus();
    await user.keyboard(" ");

    const group2 = screen.getByRole("group", { name: "Phát biểu 2" });
    within(group2).getByLabelText("Không mâu thuẫn").focus();
    await user.keyboard(" ");

    await user.click(screen.getByRole("button", { name: "Nộp bài" }));
    // "Nộp bài" enters an internal review step first — the real `onSubmit`
    // hasn't fired yet (docs/DESIGN.md §52.3).
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));

    expect(onSubmit).toHaveBeenCalledWith({
      classifications: expect.arrayContaining([
        { issueId: "s1", markedConflict: true },
        { issueId: "s2", markedConflict: false },
      ]),
    });
  });

  it("scenario is collapsible — starts expanded, can be hidden and shown again while classifying (docs/DESIGN.md §52.4)", async () => {
    const user = userEvent.setup();
    render(<CaseStudyActivity activity={activity} onSubmit={vi.fn()} />);

    expect(screen.getByText("[fixture] Kịch bản mẫu")).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Ẩn kịch bản" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.click(toggle);
    expect(screen.queryByText("[fixture] Kịch bản mẫu")).not.toBeInTheDocument();
    const reopenToggle = screen.getByRole("button", { name: "Xem lại kịch bản" });
    expect(reopenToggle).toHaveAttribute("aria-expanded", "false");

    await user.click(reopenToggle);
    expect(screen.getByText("[fixture] Kịch bản mẫu")).toBeInTheDocument();
  });

  it("review step colors each issue green (correct) or red (incorrect) before handing off", async () => {
    const user = userEvent.setup();
    render(<CaseStudyActivity activity={activity} onSubmit={vi.fn()} />);

    const group1 = screen.getByRole("group", { name: "Phát biểu 1" }); // isConflict: true
    within(group1).getByLabelText("Mâu thuẫn").focus(); // correct
    await user.keyboard(" ");

    const group2 = screen.getByRole("group", { name: "Phát biểu 2" }); // isConflict: false
    within(group2).getByLabelText("Mâu thuẫn").focus(); // incorrect
    await user.keyboard(" ");

    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    // Board-palette semantics (docs/DESIGN.md §60): `ok` = correct, `fault` = wrong.
    expect(group1.className).toMatch(/-ok/);
    expect(group2.className).toMatch(/-fault/);
    expect(within(group1).getByLabelText("Mâu thuẫn")).toBeDisabled();
  });
});
