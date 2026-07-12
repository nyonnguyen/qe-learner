import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { ClientSafeContentModule, ContentModule } from "@/schemas/content";
import { ModulePlayerClient } from "../module-player-client";

// ModulePlayerClient invalidates the `["progress-state"]` query (shared with
// map/planet pages) on every successful submit, so it needs a real
// QueryClientProvider ancestor in tests too.
function renderWithQueryClient(ui: React.ReactElement) {
  const client = new QueryClient();
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const twoActivityModule: ContentModule = {
  id: "m1",
  order: 1,
  title: "[fixture] Module",
  track: "both",
  objective: ["[fixture] objective"],
  theory: { source: "inline", value: "[fixture] theory" },
  xp: 60,
  activities: [
    {
      id: "a1",
      type: "reading",
      title: "[fixture] Reading",
      xp: 20,
      prompt: "[fixture] Đọc và tiếp tục",
      grading: { mode: "rule", passingScore: 0 },
      body: { source: "inline", value: "[fixture] body" },
    },
    {
      id: "a2",
      type: "quiz-mcq",
      title: "[fixture] Quiz",
      xp: 30,
      prompt: "[fixture] Chọn đáp án đúng",
      grading: { mode: "rule", passingScore: 70 },
      multiple: false,
      options: [
        { id: "correct", text: "Correct", correct: true },
        { id: "wrong", text: "Wrong", correct: false },
      ],
    },
  ],
};

function jsonResponse(body: unknown) {
  return { ok: true, json: async () => body } as Response;
}

describe("ModulePlayerClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sequences activities, accumulates session XP, and shows a summary screen with newly-earned badges", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          xp: 20,
          xpAwarded: 20,
          moduleStatus: { m1: "IN_PROGRESS" },
          badges: [],
          newlyEarnedBadges: [],
        })
      )
      .mockResolvedValueOnce(
        jsonResponse({
          xp: 150,
          xpAwarded: 130, // 30 activity + 100 module completion
          moduleStatus: { m1: "COMPLETED" },
          badges: ["badge-x"],
          newlyEarnedBadges: ["badge-x"],
        })
      );

    const user = userEvent.setup();
    renderWithQueryClient(
      <ModulePlayerClient
        module={twoActivityModule}
        backHref="/planet/planet-fixture-beta"
        backLabel="[fixture] Module"
      />
    );

    expect(screen.getByText("Hoạt động 1/2")).toBeInTheDocument();

    // Activity 1: reading.
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));

    await screen.findByRole("status"); // feedback panel appeared
    expect(screen.getByText(/Điểm: 100\/100/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));

    // Activity 2: quiz-mcq.
    await screen.findByText("Hoạt động 2/2");
    await user.click(screen.getByRole("radio", { name: "Correct" }));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    await screen.findByText(/Đúng! Điểm: 100\/100/);
    await user.click(screen.getByRole("button", { name: "Xem tổng kết" }));

    const summary = await screen.findByTestId("module-summary");
    expect(summary).toHaveTextContent("+150 XP");
    expect(summary).toHaveTextContent("badge-x");
    expect(summary).toHaveTextContent("Hoàn thành module!");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/progress/activity-run",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          moduleId: "m1",
          activityId: "a1",
          score: 100,
          passed: true,
          payload: { acknowledged: true },
          feedback: { acknowledged: true },
        }),
      })
    );
  });

  it("shows an error message and does not advance when the submit request fails", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ error: "boom" }) } as Response);

    const user = userEvent.setup();
    renderWithQueryClient(
      <ModulePlayerClient
        module={twoActivityModule}
        backHref="/planet/planet-fixture-beta"
        backLabel="[fixture] Module"
      />
    );

    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
    // Still on activity 1 — did not advance.
    expect(screen.getByText("Hoạt động 1/2")).toBeInTheDocument();
  });

  it("'Làm lại' resets the activity component's local state for a fresh attempt", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValue(
      jsonResponse({ xp: 0, xpAwarded: 0, moduleStatus: { m1: "IN_PROGRESS" }, badges: [], newlyEarnedBadges: [] })
    );

    const user = userEvent.setup();
    renderWithQueryClient(
      <ModulePlayerClient
        module={twoActivityModule}
        backHref="/planet/planet-fixture-beta"
        backLabel="[fixture] Module"
      />
    );

    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    await screen.findByRole("status");

    await user.click(screen.getByRole("button", { name: "Làm lại" }));

    // Fresh instance of the reading activity — checkbox unchecked again.
    await waitFor(() => expect(screen.getByRole("checkbox")).not.toBeChecked());
  });

  it("grading.mode 'sandbox-exec' (code-sandbox) calls /api/sandbox/run-code-test instead of the local grader, then submits its score/passed to /api/progress/activity-run", async () => {
    const codeSandboxModule: ClientSafeContentModule = {
      id: "m2",
      order: 1,
      title: "[fixture] Sandbox module",
      track: "both",
      objective: ["[fixture] objective"],
      theory: { source: "inline", value: "[fixture] theory" },
      xp: 40,
      activities: [
        {
          id: "cs1",
          type: "code-sandbox",
          title: "[fixture] Code sandbox",
          xp: 40,
          prompt: "[fixture] Viết test.",
          grading: { mode: "sandbox-exec", passingScore: 70 },
          language: "javascript",
          starterCode: "assert(true);",
          subjectDescription: "[fixture] mô tả hàm",
        },
      ],
    };

    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock
      // 1st call: the component's own "Chạy test" preview.
      .mockResolvedValueOnce(
        jsonResponse({
          passed: true,
          score: 100,
          correctImplResult: { passed: true, output: "" },
          buggyImplResult: { passed: false, output: "caught the bug" },
        })
      )
      // 2nd call: gradeCurrentActivity's OWN authoritative sandbox call,
      // triggered by clicking "Nộp bài" (the component's onSubmit).
      .mockResolvedValueOnce(
        jsonResponse({
          passed: true,
          score: 100,
          correctImplResult: { passed: true, output: "" },
          buggyImplResult: { passed: false, output: "caught the bug" },
        })
      )
      // 3rd call: POST /api/progress/activity-run, same contract as every
      // other activity type.
      .mockResolvedValueOnce(
        jsonResponse({ xp: 40, xpAwarded: 40, moduleStatus: { m2: "COMPLETED" }, badges: [], newlyEarnedBadges: [] })
      );

    const user = userEvent.setup();
    renderWithQueryClient(
      <ModulePlayerClient
        module={codeSandboxModule}
        backHref="/planet/planet-fixture-beta"
        backLabel="[fixture] Sandbox module"
      />
    );

    await user.click(screen.getByRole("button", { name: "Chạy test" }));
    await screen.findByRole("status");

    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    await screen.findByText(/Đúng! Điểm: 100\/100/);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/sandbox/run-code-test",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ moduleId: "m2", activityId: "cs1", code: "assert(true);" }) })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/progress/activity-run",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          moduleId: "m2",
          activityId: "cs1",
          score: 100,
          passed: true,
          payload: { code: "assert(true);" },
          feedback: {
            correctImplResult: { passed: true, output: "" },
            buggyImplResult: { passed: false, output: "caught the bug" },
          },
        }),
      })
    );
  });
});
