import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { RoleplayAiActivityData } from "../roleplay-ai";
import { RoleplayAiActivity } from "../roleplay-ai";

const activity: RoleplayAiActivityData = {
  id: "a1",
  type: "roleplay-ai",
  title: "[fixture] Roleplay",
  xp: 30,
  prompt: "[fixture] Trình bày bug với dev.",
  grading: { mode: "rule", passingScore: 70 },
  persona: "[fixture] Dev bận rộn",
  scenario: "[fixture] Bạn vừa phát hiện 1 bug.",
  goals: ["[fixture] Trình bày rõ bước tái hiện"],
};

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RoleplayAiActivity", () => {
  it("renders persona/scenario/goals and does not show 'Kết thúc hội thoại' before any message is sent", () => {
    render(<RoleplayAiActivity activity={activity} moduleId="m1" onSubmit={vi.fn()} />);
    expect(screen.getByText(/Dev bận rộn/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kết thúc hội thoại" })).not.toBeInTheDocument();
  });

  it("sends a message, shows the AI reply, then allows ending the conversation", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ reply: "Ừ nói nhanh đi." }) } as Response);

    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<RoleplayAiActivity activity={activity} moduleId="m1" onSubmit={onSubmit} />);

    await user.type(screen.getByPlaceholderText("Nhập tin nhắn..."), "Em phát hiện 1 bug ạ");
    await user.click(screen.getByRole("button", { name: "Gửi" }));

    await waitFor(() => expect(screen.getByText("Ừ nói nhanh đi.")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/roleplay/chat",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ moduleId: "m1", activityId: "a1", history: [], message: "Em phát hiện 1 bug ạ" }),
      })
    );

    await user.click(screen.getByRole("button", { name: "Kết thúc hội thoại" }));
    expect(onSubmit).toHaveBeenCalledWith({ ended: true, messageCount: 1 });
  });

  it("shows an error message and lets the user retry when the chat request fails", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) } as Response);

    const user = userEvent.setup();
    render(<RoleplayAiActivity activity={activity} moduleId="m1" onSubmit={vi.fn()} />);

    await user.type(screen.getByPlaceholderText("Nhập tin nhắn..."), "Chào anh");
    await user.click(screen.getByRole("button", { name: "Gửi" }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Không gửi được tin nhắn"));
  });
});
