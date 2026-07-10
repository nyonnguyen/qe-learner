import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { PyramidBuilderActivityData } from "../pyramid-builder";
import { PyramidBuilderActivity } from "../pyramid-builder";

const activity: PyramidBuilderActivityData = {
  id: "a1",
  type: "pyramid-builder",
  title: "[fixture] Pyramid",
  xp: 30,
  prompt: "[fixture] Xếp mỗi loại test vào đúng tầng",
  grading: { mode: "rule", passingScore: 70 },
  tiers: [
    { id: "unit", label: "Unit" },
    { id: "e2e", label: "E2E" },
  ],
  items: [
    { id: "i1", label: "Unit test", correctTierId: "unit" },
    { id: "i2", label: "UI smoke test", correctTierId: "e2e" },
  ],
};

describe("PyramidBuilderActivity", () => {
  it("renders a <select> per item — the primary, keyboard-operable interaction (no drag-only path)", () => {
    render(<PyramidBuilderActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("combobox", { name: /Unit test/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /UI smoke test/ })).toBeInTheDocument();
  });

  it("disables submit until every item is assigned a tier", async () => {
    const user = userEvent.setup();
    render(<PyramidBuilderActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    await user.selectOptions(screen.getByRole("combobox", { name: /Unit test/ }), "Unit");
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits assignments via <select> only (keyboard-operable)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<PyramidBuilderActivity activity={activity} onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByRole("combobox", { name: /Unit test/ }), "Unit");
    await user.selectOptions(screen.getByRole("combobox", { name: /UI smoke test/ }), "E2E");
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({
      assignments: expect.arrayContaining([
        { itemId: "i1", tierId: "unit" },
        { itemId: "i2", tierId: "e2e" },
      ]),
    });
  });
});
