import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { EpPartitionActivityData } from "../ep-partition";
import { EpPartitionActivity } from "../ep-partition";

const activity: EpPartitionActivityData = {
  id: "a1",
  type: "ep-partition",
  title: "[fixture] EP",
  xp: 30,
  prompt: "[fixture] Gán giá trị vào phân vùng",
  grading: { mode: "rule", passingScore: 70 },
  domainDescription: "[fixture] Miền giá trị 1-100",
  partitions: [
    { id: "valid", label: "Hợp lệ", valid: true },
    { id: "invalid", label: "Không hợp lệ", valid: false },
  ],
  values: [
    { id: "v1", value: "50", partitionId: "valid" },
    { id: "v2", value: "150", partitionId: "invalid" },
  ],
};

describe("EpPartitionActivity", () => {
  it("renders a <select> per value — the primary, keyboard-operable interaction (no drag-only path)", () => {
    render(<EpPartitionActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("combobox", { name: /giá trị 50/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /giá trị 150/ })).toBeInTheDocument();
  });

  it("disables submit until every value is assigned a partition", async () => {
    const user = userEvent.setup();
    render(<EpPartitionActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    await user.selectOptions(screen.getByRole("combobox", { name: /giá trị 50/ }), "Hợp lệ");
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits assignments via <select> only (keyboard-operable)", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<EpPartitionActivity activity={activity} onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByRole("combobox", { name: /giá trị 50/ }), "Hợp lệ");
    await user.selectOptions(screen.getByRole("combobox", { name: /giá trị 150/ }), "Không hợp lệ");
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({
      assignments: expect.arrayContaining([
        { valueId: "v1", partitionId: "valid" },
        { valueId: "v2", partitionId: "invalid" },
      ]),
    });
  });
});
