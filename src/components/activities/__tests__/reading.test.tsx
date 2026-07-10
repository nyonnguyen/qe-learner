import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { ReadingActivityData } from "../reading";
import { ReadingActivity } from "../reading";

const activity: ReadingActivityData = {
  id: "a1",
  type: "reading",
  title: "[fixture] Reading",
  xp: 20,
  prompt: "[fixture] Đọc câu chuyện mở đầu",
  grading: { mode: "rule", passingScore: 0 },
  body: { source: "inline", value: "[fixture] Ngày xửa ngày xưa..." },
};

describe("ReadingActivity", () => {
  it("renders the inline body text", () => {
    render(<ReadingActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByText("[fixture] Ngày xửa ngày xưa...")).toBeInTheDocument();
  });

  it("disables the submit button until the checkbox is ticked", () => {
    render(<ReadingActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Tiếp tục" })).toBeDisabled();
  });

  it("emits { acknowledged: true } after ticking the checkbox and submitting — fully via keyboard", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<ReadingActivity activity={activity} onSubmit={onSubmit} />);

    await user.tab(); // focus checkbox
    await user.keyboard(" "); // toggle via keyboard
    expect(screen.getByRole("checkbox")).toBeChecked();

    await user.tab(); // focus submit button
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith({ acknowledged: true });
  });

  it("renders a placeholder note for file-based bodies", () => {
    const fileActivity: ReadingActivityData = {
      ...activity,
      body: { source: "file", path: "planets/1/1.1.1.mdx" },
    };
    render(<ReadingActivity activity={fileActivity} onSubmit={vi.fn()} />);
    expect(screen.getByText(/planets\/1\/1\.1\.1\.mdx/)).toBeInTheDocument();
  });
});
