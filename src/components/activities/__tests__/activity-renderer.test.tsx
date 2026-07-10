import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { Activity } from "@/schemas/content";
import { ActivityRenderer } from "../activity-renderer";

const readingActivity: Activity = {
  id: "r1",
  type: "reading",
  title: "[fixture] Reading",
  xp: 20,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 0 },
  body: { source: "inline", value: "[fixture] body text" },
};

const quizActivity: Activity = {
  id: "q1",
  type: "quiz-mcq",
  title: "[fixture] Quiz",
  xp: 30,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 70 },
  multiple: false,
  options: [
    { id: "c", text: "Correct", correct: true },
    { id: "w", text: "Wrong", correct: false },
  ],
};

const pyramidActivity: Activity = {
  id: "p1",
  type: "pyramid-builder",
  title: "[fixture] Pyramid",
  xp: 30,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 70 },
  tiers: [{ id: "unit", label: "Unit" }, { id: "e2e", label: "E2E" }],
  items: [{ id: "i1", label: "Unit test", correctTierId: "unit" }],
};

const unsupportedActivity: Activity = {
  id: "rp1",
  type: "roleplay-ai",
  title: "[fixture] Roleplay",
  xp: 30,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 70 },
  persona: "[fixture] persona",
  scenario: "[fixture] scenario",
  goals: ["[fixture] goal"],
};

describe("ActivityRenderer (registry dispatch)", () => {
  it("dispatches `reading` to ReadingActivity", () => {
    render(<ActivityRenderer activity={readingActivity} onSubmit={vi.fn()} />);
    expect(screen.getByText("[fixture] body text")).toBeInTheDocument();
  });

  it("dispatches `quiz-mcq` to QuizMcqActivity and forwards onSubmit", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<ActivityRenderer activity={quizActivity} onSubmit={onSubmit} />);

    await user.click(screen.getByRole("radio", { name: "Correct" }));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({ selectedOptionIds: ["c"] });
  });

  it("dispatches `pyramid-builder` to PyramidBuilderActivity", () => {
    render(<ActivityRenderer activity={pyramidActivity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("combobox", { name: /Unit test/ })).toBeInTheDocument();
  });

  it("renders a visible (not silent) placeholder for an activity type with no component yet (Phase 4: roleplay-ai)", () => {
    render(<ActivityRenderer activity={unsupportedActivity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("roleplay-ai");
  });
});
