import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { FlashcardActivityData } from "../flashcard";
import { FlashcardActivity } from "../flashcard";

const activity: FlashcardActivityData = {
  id: "a1",
  type: "flashcard",
  title: "[fixture] Flashcard",
  xp: 20,
  prompt: "[fixture] Lật hết các thẻ",
  grading: { mode: "rule", passingScore: 70 },
  cards: [
    { id: "c1", front: "Front 1", back: "Back 1" },
    { id: "c2", front: "Front 2", back: "Back 2" },
  ],
};

describe("FlashcardActivity", () => {
  it("shows the front of each card initially and the viewed counter at 0", () => {
    render(<FlashcardActivity activity={activity} onSubmit={vi.fn()} />);
    expect(screen.getByText("Front 1")).toBeInTheDocument();
    expect(screen.getByText("Front 2")).toBeInTheDocument();
    expect(screen.getByText("Đã xem 0/2 thẻ")).toBeInTheDocument();
  });

  it("flips a card to reveal its back via keyboard (Tab + Enter) and tracks it as viewed", async () => {
    const user = userEvent.setup();
    render(<FlashcardActivity activity={activity} onSubmit={vi.fn()} />);

    await user.tab(); // focus first card
    await user.keyboard("{Enter}");

    expect(screen.getByText("Back 1")).toBeInTheDocument();
    expect(screen.getByText("Đã xem 1/2 thẻ")).toBeInTheDocument();
  });

  it("submits viewedCardIds covering only cards actually flipped", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<FlashcardActivity activity={activity} onSubmit={onSubmit} />);

    await user.click(screen.getByText("Front 1"));
    await user.click(screen.getByRole("button", { name: "Hoàn thành" }));

    expect(onSubmit).toHaveBeenCalledWith({ viewedCardIds: ["c1"] });
  });

  it("colors a card's front face once it has been viewed, not just the small checkmark icon", async () => {
    const user = userEvent.setup();
    render(<FlashcardActivity activity={activity} onSubmit={vi.fn()} />);

    expect(screen.getByText("Front 2").parentElement?.className).not.toMatch(/primary/);

    await user.click(screen.getByText("Front 1")); // flip to back
    await user.click(screen.getByText("Back 1")); // flip back to front

    expect(screen.getByText("Front 1").parentElement?.className).toMatch(/border-primary/);
    expect(screen.getByText("Front 2").parentElement?.className).not.toMatch(/primary/);
  });

  it("allows submitting with every card viewed", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<FlashcardActivity activity={activity} onSubmit={onSubmit} />);

    await user.click(screen.getByText("Front 1"));
    await user.click(screen.getByText("Front 2"));
    await user.click(screen.getByRole("button", { name: "Hoàn thành" }));

    expect(onSubmit).toHaveBeenCalledWith({ viewedCardIds: expect.arrayContaining(["c1", "c2"]) });
  });
});
