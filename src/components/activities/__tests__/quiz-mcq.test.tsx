import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { QuizMcqActivityData } from "../quiz-mcq";
import { QuizMcqActivity } from "../quiz-mcq";

const singleChoice: QuizMcqActivityData = {
  id: "a1",
  type: "quiz-mcq",
  title: "[fixture] Quiz",
  xp: 30,
  prompt: "[fixture] Pick the correct answer.",
  grading: { mode: "rule", passingScore: 70 },
  multiple: false,
  options: [
    { id: "correct", text: "[fixture] Correct answer", correct: true },
    { id: "wrong", text: "[fixture] Wrong answer", correct: false },
  ],
};

describe("QuizMcqActivity", () => {
  it("disables submit until an option is selected", () => {
    render(<QuizMcqActivity activity={singleChoice} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("selects an option and submits via keyboard only (Tab + Enter)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<QuizMcqActivity activity={singleChoice} onSubmit={onSubmit} />);

    await user.tab(); // first option
    await user.keyboard("{Enter}");
    await user.tab(); // second option
    await user.tab(); // submit button
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith({ selectedOptionIds: ["correct"] });
  });

  it("single-choice: selecting a second option replaces the first (radiogroup behavior)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<QuizMcqActivity activity={singleChoice} onSubmit={onSubmit} />);

    await user.click(screen.getByRole("radio", { name: /Correct answer/ }));
    await user.click(screen.getByRole("radio", { name: /Wrong answer/ }));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({ selectedOptionIds: ["wrong"] });
  });

  it("multi-select: allows toggling more than one option", async () => {
    const multi: QuizMcqActivityData = {
      ...singleChoice,
      multiple: true,
      options: [
        { id: "c1", text: "C1", correct: true },
        { id: "c2", text: "C2", correct: true },
      ],
    };
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<QuizMcqActivity activity={multi} onSubmit={onSubmit} />);

    await user.click(screen.getByRole("checkbox", { name: "C1" }));
    await user.click(screen.getByRole("checkbox", { name: "C2" }));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({ selectedOptionIds: expect.arrayContaining(["c1", "c2"]) });
  });
});
