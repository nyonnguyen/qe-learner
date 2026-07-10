import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { TestcaseWriterActivityData } from "../testcase-writer";
import { TestcaseWriterActivity } from "../testcase-writer";

const activity: TestcaseWriterActivityData = {
  id: "a1",
  type: "testcase-writer",
  title: "[fixture] Write a test case",
  xp: 30,
  prompt: "[fixture] Điền test case theo template",
  grading: { mode: "rule", passingScore: 70 },
  template: ["Tiêu đề", "Các bước"],
};

describe("TestcaseWriterActivity", () => {
  it("renders one labeled textarea per template field", () => {
    render(<TestcaseWriterActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("Tiêu đề")).toBeInTheDocument();
    expect(screen.getByLabelText("Các bước")).toBeInTheDocument();
  });

  it("disables submit until every field is filled", async () => {
    const user = userEvent.setup();
    render(<TestcaseWriterActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    await user.type(screen.getByLabelText("Tiêu đề"), "Đăng nhập thành công");
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits values in template order", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<TestcaseWriterActivity activity={activity} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Tiêu đề"), "Đăng nhập");
    await user.type(screen.getByLabelText("Các bước"), "1. Mở trang login");
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    expect(onSubmit).toHaveBeenCalledWith({ values: ["Đăng nhập", "1. Mở trang login"] });
  });
});
