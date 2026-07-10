import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { BugReportActivityData } from "../bug-report";
import { BugReportActivity } from "../bug-report";

const activity: BugReportActivityData = {
  id: "a1",
  type: "bug-report",
  title: "[fixture] Write a bug report",
  xp: 30,
  prompt: "[fixture] Điền bug report theo cấu trúc chuẩn",
  grading: { mode: "rule", passingScore: 70 },
  requiredFields: ["Tiêu đề", "Kết quả thực tế"],
};

describe("BugReportActivity", () => {
  it("renders one labeled textarea per required field", () => {
    render(<BugReportActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("Tiêu đề")).toBeInTheDocument();
    expect(screen.getByLabelText("Kết quả thực tế")).toBeInTheDocument();
  });

  it("disables submit until every field is filled", async () => {
    const user = userEvent.setup();
    render(<BugReportActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    await user.type(screen.getByLabelText("Tiêu đề"), "Nút Checkout không hoạt động");
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits values in requiredFields order", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<BugReportActivity activity={activity} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Tiêu đề"), "Nút Checkout không hoạt động");
    await user.type(screen.getByLabelText("Kết quả thực tế"), "Không có gì xảy ra");
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({
      values: ["Nút Checkout không hoạt động", "Không có gì xảy ra"],
    });
  });
});
