import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { QuizMatchActivityData } from "../quiz-match";
import { QuizMatchActivity } from "../quiz-match";

const activity: QuizMatchActivityData = {
  id: "a1",
  type: "quiz-match",
  title: "[fixture] Match",
  xp: 30,
  prompt: "[fixture] Ghép nguyên tắc với định nghĩa",
  grading: { mode: "rule", passingScore: 70 },
  pairs: [
    { id: "p1", left: "Nguyên tắc A", right: "Định nghĩa A" },
    { id: "p2", left: "Nguyên tắc B", right: "Định nghĩa B" },
  ],
};

describe("QuizMatchActivity", () => {
  it("renders a <select> per left item — the primary, keyboard-operable interaction (no drag-only path)", () => {
    render(<QuizMatchActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("combobox", { name: /Nguyên tắc A/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Nguyên tắc B/ })).toBeInTheDocument();
  });

  it("disables submit until every left item has a selection", async () => {
    const user = userEvent.setup();
    render(<QuizMatchActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    await user.selectOptions(screen.getByRole("combobox", { name: /Nguyên tắc A/ }), "Định nghĩa A");
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits matches keyed by pair id via <select> only (keyboard-operable)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<QuizMatchActivity activity={activity} onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByRole("combobox", { name: /Nguyên tắc A/ }), "Định nghĩa A");
    await user.selectOptions(screen.getByRole("combobox", { name: /Nguyên tắc B/ }), "Định nghĩa B");
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({
      matches: expect.arrayContaining([
        { leftId: "p1", rightId: "p1" },
        { leftId: "p2", rightId: "p2" },
      ]),
    });
  });
});
