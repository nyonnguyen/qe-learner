import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { CodeSandboxActivityData } from "../code-sandbox";
import { CodeSandboxActivity } from "../code-sandbox";

const activity: CodeSandboxActivityData = {
  id: "a1",
  type: "code-sandbox",
  title: "[fixture] Code sandbox",
  xp: 40,
  prompt: "[fixture] Viết test cho hàm calculateDiscount.",
  grading: { mode: "sandbox-exec", passingScore: 70 },
  language: "javascript",
  starterCode: 'assert(subjectUnderTest(100, 10) === 90, "10% off 100 should be 90");',
  subjectDescription: "[fixture] Hàm nhận (price, discountPercent), trả về giá sau khi giảm.",
};

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CodeSandboxActivity", () => {
  it("renders the subject description and pre-fills the editor with starterCode — never shows any subject impl source", () => {
    render(<CodeSandboxActivity activity={activity} moduleId="m1" onSubmit={vi.fn()} />);
    expect(screen.getByText(/Hàm nhận \(price, discountPercent\)/)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Code test/ })).toHaveValue(activity.starterCode);
    // The type of `activity` itself has no subjectCorrectImpl/subjectBuggyImpl
    // field at all (see `ClientSafeActivity`) — this just double-checks the
    // rendered DOM doesn't somehow leak anything unexpected either.
    expect(document.body.textContent).not.toContain("subjectCorrectImpl");
  });

  it("disables 'Nộp bài' until at least one 'Chạy test' run has completed", () => {
    render(<CodeSandboxActivity activity={activity} moduleId="m1" onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("runs the sandbox, shows PASS/FAIL for both impl results, then allows submitting the code", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        passed: true,
        score: 100,
        correctImplResult: { passed: true, output: "" },
        buggyImplResult: { passed: false, output: "expected 0, got -10" },
      }),
    } as Response);

    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<CodeSandboxActivity activity={activity} moduleId="m1" onSubmit={onSubmit} />);

    await user.click(screen.getByRole("button", { name: "Chạy test" }));

    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
    expect(screen.getByRole("status")).toHaveTextContent("PASS");
    expect(screen.getByRole("status")).toHaveTextContent("FAIL");
    expect(screen.getByRole("status")).toHaveTextContent("đã chứng minh được test có thể FAIL đúng lúc");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sandbox/run-code-test",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ moduleId: "m1", activityId: "a1", code: activity.starterCode }),
      })
    );

    const submitButton = screen.getByRole("button", { name: "Nộp bài" });
    expect(submitButton).not.toBeDisabled();
    await user.click(submitButton);
    expect(onSubmit).toHaveBeenCalledWith({ code: activity.starterCode });
  });

  it("shows the raw output when a result did NOT match the expected pass/fail direction", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        passed: false,
        score: 0,
        correctImplResult: { passed: false, output: "AssertionError: expected 90 got 91" },
        buggyImplResult: { passed: true, output: "" },
      }),
    } as Response);

    const user = userEvent.setup();
    render(<CodeSandboxActivity activity={activity} moduleId="m1" onSubmit={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Chạy test" }));

    await waitFor(() => expect(screen.getByText(/AssertionError: expected 90 got 91/)).toBeInTheDocument());
    expect(screen.getByRole("status")).toHaveTextContent("Test chưa đạt");
  });

  it("shows an error message when the sandbox request itself fails (e.g. 503 busy)", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({ error: "SANDBOX_BUSY", message: "Sandbox đang quá tải, vui lòng thử lại sau ít giây." }),
    } as Response);

    const user = userEvent.setup();
    render(<CodeSandboxActivity activity={activity} moduleId="m1" onSubmit={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Chạy test" }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("quá tải"));
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("lets the learner edit the code before running tests", async () => {
    const user = userEvent.setup();
    render(<CodeSandboxActivity activity={activity} moduleId="m1" onSubmit={vi.fn()} />);
    const textarea = screen.getByRole("textbox", { name: /Code test/ });
    await user.clear(textarea);
    await user.type(textarea, "assert(false);");
    expect(textarea).toHaveValue("assert(false);");
  });
});
