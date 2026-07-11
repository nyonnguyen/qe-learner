import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { PromptWriterActivityData } from "../prompt-writer";
import { PromptWriterActivity } from "../prompt-writer";

const activity: PromptWriterActivityData = {
  id: "a1",
  type: "prompt-writer",
  title: "[fixture] Write a prompt",
  xp: 30,
  prompt: "[fixture] Soạn prompt theo template 5 phần",
  grading: { mode: "rule", passingScore: 70 },
  template: ["Role", "Task"],
};

describe("PromptWriterActivity", () => {
  it("renders one labeled textarea per template field", () => {
    render(<PromptWriterActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("Role")).toBeInTheDocument();
    expect(screen.getByLabelText("Task")).toBeInTheDocument();
  });

  it("disables submit until every field is filled", async () => {
    const user = userEvent.setup();
    render(<PromptWriterActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    await user.type(screen.getByLabelText("Role"), "Senior QA analyst");
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits values in template order", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<PromptWriterActivity activity={activity} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Role"), "Senior QA analyst");
    await user.type(screen.getByLabelText("Task"), "Generate boundary test cases");
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({ values: ["Senior QA analyst", "Generate boundary test cases"] });
  });
});
