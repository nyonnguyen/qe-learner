import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { DecisionTableActivityData } from "../decision-table";
import { DecisionTableActivity } from "../decision-table";

const activity: DecisionTableActivityData = {
  id: "a1",
  type: "decision-table",
  title: "[fixture] Decision table",
  xp: 30,
  prompt: "[fixture] Điền hành động cho mỗi rule",
  grading: { mode: "rule", passingScore: 70 },
  conditions: ["VIP"],
  actions: ["Miễn phí ship"],
  rules: [{ id: "rule-1", conditionValues: [true], actionValues: [true] }],
};

describe("DecisionTableActivity", () => {
  it("renders conditions read-only and one checkbox per action per rule", () => {
    render(<DecisionTableActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByText("✓")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Miễn phí ship cho rule-1/ })).toBeInTheDocument();
  });

  it("submits ruleActionValues reflecting the checked boxes (keyboard-operable native checkbox)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<DecisionTableActivity activity={activity} onSubmit={onSubmit} />);

    await user.click(screen.getByRole("checkbox", { name: /Miễn phí ship cho rule-1/ }));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({
      ruleActionValues: [{ ruleId: "rule-1", actionValues: [true] }],
    });
  });
});
