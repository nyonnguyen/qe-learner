import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";

// Smoke test — xác nhận shadcn/ui Button render + phản hồi click.
describe("Button (shadcn/ui smoke)", () => {
  it("renders its label and handles click", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Bắt đầu học</Button>);

    const button = screen.getByRole("button", { name: "Bắt đầu học" });
    expect(button).toBeInTheDocument();

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
