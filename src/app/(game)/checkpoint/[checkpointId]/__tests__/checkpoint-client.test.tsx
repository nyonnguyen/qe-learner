import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { CheckpointQuiz } from "@/schemas/content";
import { CheckpointClient } from "../checkpoint-client";

function renderWithQueryClient(ui: React.ReactElement) {
  const client = new QueryClient();
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const quiz: CheckpointQuiz = {
  id: "cp-1",
  title: "[fixture] Checkpoint nền tảng",
  passingScore: 70,
  questions: [
    {
      id: "q1",
      text: "[fixture] Câu 1",
      options: [
        { id: "q1-correct", text: "Đúng", correct: true },
        { id: "q1-wrong", text: "Sai", correct: false },
      ],
    },
    {
      id: "q2",
      text: "[fixture] Câu 2",
      options: [
        { id: "q2-correct", text: "Đúng", correct: true },
        { id: "q2-wrong", text: "Sai", correct: false },
      ],
    },
  ],
};

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CheckpointClient", () => {
  it("disables submit until every question is answered", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CheckpointClient checkpointId="cp-1" quiz={quiz} />);
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();

    const group1 = screen.getByRole("group", { name: /Câu 1/ });
    await user.click(within(group1).getByLabelText("Đúng"));
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("submits selections and shows a PASS result", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ checkpointId: "cp-1", score: 100, passed: true, correctCount: 2, totalCount: 2 }),
    } as Response);

    const user = userEvent.setup();
    renderWithQueryClient(<CheckpointClient checkpointId="cp-1" quiz={quiz} />);

    await user.click(within(screen.getByRole("group", { name: /Câu 1/ })).getByLabelText("Đúng"));
    await user.click(within(screen.getByRole("group", { name: /Câu 2/ })).getByLabelText("Đúng"));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    await waitFor(() => expect(screen.getByTestId("checkpoint-result")).toHaveAttribute("data-passed", "true"));
    expect(screen.getByText(/Đạt!/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Về bản đồ hành tinh/ })).toHaveAttribute("href", "/map");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/checkpoint/cp-1",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ selectedOptionIds: { q1: "q1-correct", q2: "q2-correct" } }),
      })
    );

    // Score badge (docs/DESIGN.md §52.1) shows the numeric score.
    expect(screen.getByText("100/100")).toBeInTheDocument();
  });

  it("result view colors each question's fieldset green (correct) or red (incorrect)", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ checkpointId: "cp-1", score: 50, passed: false, correctCount: 1, totalCount: 2 }),
    } as Response);

    const user = userEvent.setup();
    renderWithQueryClient(<CheckpointClient checkpointId="cp-1" quiz={quiz} />);

    await user.click(within(screen.getByRole("group", { name: /Câu 1/ })).getByLabelText("Đúng"));
    await user.click(within(screen.getByRole("group", { name: /Câu 2/ })).getByLabelText("Sai"));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    await waitFor(() => expect(screen.getByTestId("checkpoint-result")).toBeInTheDocument());

    const groups = screen.getAllByRole("group");
    const q1Group = groups.find((g) => g.textContent?.includes("Câu 1"));
    const q2Group = groups.find((g) => g.textContent?.includes("Câu 2"));

    // Board-palette semantics (docs/DESIGN.md §60): `ok` = correct, `fault` = wrong.
    expect(q1Group?.className).toMatch(/-ok/);
    expect(q2Group?.className).toMatch(/-fault/);
  });

  it("shows a FAIL result with a 'Làm lại' (retry) button, no lockout", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ checkpointId: "cp-1", score: 0, passed: false, correctCount: 0, totalCount: 2 }),
    } as Response);

    const user = userEvent.setup();
    renderWithQueryClient(<CheckpointClient checkpointId="cp-1" quiz={quiz} />);

    await user.click(within(screen.getByRole("group", { name: /Câu 1/ })).getByLabelText("Sai"));
    await user.click(within(screen.getByRole("group", { name: /Câu 2/ })).getByLabelText("Sai"));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    await waitFor(() => expect(screen.getByTestId("checkpoint-result")).toHaveAttribute("data-passed", "false"));
    expect(screen.getByText(/Chưa đạt/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Làm lại" }));
    expect(screen.queryByTestId("checkpoint-result")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  });

  it("quick-nav chip strip shows one chip per question, neutral when unanswered and primary once answered (docs/DESIGN.md §52.4)", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CheckpointClient checkpointId="cp-1" quiz={quiz} />);

    const chip1 = screen.getByRole("button", { name: "Đi tới câu 1" });
    const chip2 = screen.getByRole("button", { name: "Đi tới câu 2" });
    expect(chip1.className).toMatch(/bg-muted/);
    expect(chip2.className).toMatch(/bg-muted/);

    await user.click(within(screen.getByRole("group", { name: /Câu 1/ })).getByLabelText("Đúng"));
    expect(chip1.className).toMatch(/bg-primary/);
    expect(chip2.className).toMatch(/bg-muted/);
  });

  it("clicking a chip scrolls its question's fieldset into view", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CheckpointClient checkpointId="cp-1" quiz={quiz} />);

    const group2 = screen.getByRole("group", { name: /Câu 2/ });
    const scrollIntoViewMock = vi.fn();
    group2.scrollIntoView = scrollIntoViewMock;

    await user.click(screen.getByRole("button", { name: "Đi tới câu 2" }));
    expect(scrollIntoViewMock).toHaveBeenCalled();
  });

  it("chip strip turns green/red matching the result fieldsets after submitting", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ checkpointId: "cp-1", score: 50, passed: false, correctCount: 1, totalCount: 2 }),
    } as Response);

    const user = userEvent.setup();
    renderWithQueryClient(<CheckpointClient checkpointId="cp-1" quiz={quiz} />);

    await user.click(within(screen.getByRole("group", { name: /Câu 1/ })).getByLabelText("Đúng"));
    await user.click(within(screen.getByRole("group", { name: /Câu 2/ })).getByLabelText("Sai"));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    await waitFor(() => expect(screen.getByTestId("checkpoint-result")).toBeInTheDocument());

    const chip1 = screen.getByRole("button", { name: "Đi tới câu 1" });
    const chip2 = screen.getByRole("button", { name: "Đi tới câu 2" });
    expect(chip1.className).toMatch(/-ok/);
    expect(chip2.className).toMatch(/-fault/);
  });

  it("shows an error message and stays on the form when the request fails", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) } as Response);

    const user = userEvent.setup();
    renderWithQueryClient(<CheckpointClient checkpointId="cp-1" quiz={quiz} />);

    await user.click(within(screen.getByRole("group", { name: /Câu 1/ })).getByLabelText("Đúng"));
    await user.click(within(screen.getByRole("group", { name: /Câu 2/ })).getByLabelText("Đúng"));
    await user.click(screen.getByRole("button", { name: "Nộp bài" }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Không nộp được bài"));
    expect(screen.queryByTestId("checkpoint-result")).not.toBeInTheDocument();
  });
});
