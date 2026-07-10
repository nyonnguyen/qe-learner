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

  it("submits classifications via native radio inputs, operable by keyboard only (Tab + Space + arrow keys)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<CaseStudyActivity activity={activity} onSubmit={onSubmit} />);

    await user.tab(); // "Mâu thuẫn" radio for "s1" (first stop of that group)
    await user.keyboard(" "); // selects "Mâu thuẫn" for s1

    await user.tab(); // lands on first radio of group s2
    await user.keyboard("{ArrowDown}"); // moves to + selects "Không mâu thuẫn" for s2

    await user.tab(); // submit button
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith({
      classifications: expect.arrayContaining([
        { issueId: "s1", markedConflict: true },
        { issueId: "s2", markedConflict: false },
      ]),
    });
  });
});
