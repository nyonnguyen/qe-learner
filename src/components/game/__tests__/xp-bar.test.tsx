import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { XpBar } from "../xp-bar";

describe("XpBar", () => {
  it("shows level 1 and 0% progress at xp=0", () => {
    render(<XpBar xp={0} />);
    expect(screen.getByText("Cấp 1")).toBeInTheDocument();
    expect(screen.getByText("0 XP")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("shows the derived level + XP-within-level for a mid-level value", () => {
    render(<XpBar xp={1450} />);
    expect(screen.getByText("Cấp 2")).toBeInTheDocument();
    expect(screen.getByText("1450 XP")).toBeInTheDocument();
    // 450/1000 = 45%
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "45");
  });

  it("rolls over to the next level exactly at a 1000-XP boundary", () => {
    render(<XpBar xp={1000} />);
    expect(screen.getByText("Cấp 2")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("compact mode omits the extra 'XP còn lại' caption line", () => {
    render(<XpBar xp={200} compact />);
    expect(screen.queryByText(/còn \d+ XP để lên Cấp/)).not.toBeInTheDocument();
  });

  it("non-compact mode shows the 'XP còn lại' caption line", () => {
    render(<XpBar xp={200} />);
    expect(screen.getByText(/còn 800 XP để lên Cấp 2/)).toBeInTheDocument();
  });
});
