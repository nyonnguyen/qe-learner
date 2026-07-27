import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { ClientSafeActivity } from "@/schemas/content";
import { ActivityReviewDrawer } from "../activity-review-drawer";

const activities: ClientSafeActivity[] = [
  {
    id: "a1",
    type: "reading",
    title: "[fixture] Reading",
    xp: 10,
    prompt: "[fixture] Đọc kỹ đoạn văn",
    grading: { mode: "rule", passingScore: 0 },
    body: { source: "inline", value: "[fixture] body" },
  },
  {
    id: "a2",
    type: "case-study",
    title: "[fixture] Case study",
    xp: 30,
    prompt: "[fixture] Phân loại từng phát biểu",
    grading: { mode: "rule", passingScore: 70 },
    scenario: { source: "inline", value: "[fixture] Kịch bản mẫu" },
    issues: [{ id: "s1", text: "Phát biểu 1", isConflict: true }],
  },
  {
    id: "a3",
    type: "reading",
    title: "[fixture] Reading 2 (not yet reached)",
    xp: 10,
    prompt: "[fixture] Chưa tới hoạt động này",
    grading: { mode: "rule", passingScore: 0 },
    body: { source: "inline", value: "[fixture] body 2" },
  },
];

const theory = { source: "inline" as const, value: "[fixture] theory content" };

describe("ActivityReviewDrawer", () => {
  it("still shows the trigger + theory entry at index === 0, when there are no prior activities yet", async () => {
    const user = userEvent.setup();
    render(<ActivityReviewDrawer activities={activities} index={0} theory={theory} moduleTitle="[fixture] Module" />);

    expect(screen.getByRole("button", { name: /Xem lại/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Xem lại/ }));

    expect(screen.getByText("Lý thuyết: [fixture] Module")).toBeInTheDocument();
    expect(screen.getByText("[fixture] theory content")).toBeInTheDocument();
    // No activity has been passed through yet.
    expect(screen.queryByText(/\[fixture\] Reading/)).not.toBeInTheDocument();
  }, 15000); // headroom for the default 5000ms timeout under heavy parallel-suite CPU contention (unrelated to this test's own logic)

  it("lists the theory plus only activities BEFORE the current index, with title + prompt", async () => {
    const user = userEvent.setup();
    render(<ActivityReviewDrawer activities={activities} index={2} theory={theory} moduleTitle="[fixture] Module" />);

    await user.click(screen.getByRole("button", { name: /Xem lại/ }));

    expect(screen.getByText("Lý thuyết: [fixture] Module")).toBeInTheDocument();
    expect(screen.getByText(/\[fixture\] Reading/)).toBeInTheDocument();
    expect(screen.getByText("[fixture] Đọc kỹ đoạn văn")).toBeInTheDocument();
    expect(screen.getByText(/\[fixture\] Case study/)).toBeInTheDocument();
    // Not-yet-reached activity (index 2, current position) must NOT appear.
    expect(screen.queryByText("[fixture] Reading 2 (not yet reached)")).not.toBeInTheDocument();
  });

  it("includes the case-study scenario text alongside its prompt", async () => {
    const user = userEvent.setup();
    render(<ActivityReviewDrawer activities={activities} index={2} theory={theory} moduleTitle="[fixture] Module" />);

    await user.click(screen.getByRole("button", { name: /Xem lại/ }));

    expect(screen.getByText(/\[fixture\] Kịch bản mẫu/)).toBeInTheDocument();
  });
});
