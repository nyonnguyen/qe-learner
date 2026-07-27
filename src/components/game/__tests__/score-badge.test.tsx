import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { ScoreBadge } from "../score-badge";

describe("ScoreBadge", () => {
  it("shows the numeric score out of 100", () => {
    render(<ScoreBadge percent={87} />);
    expect(screen.getByText("87/100")).toBeInTheDocument();
  });

  it("rounds fractional (average) scores", () => {
    render(<ScoreBadge percent={66.6} />);
    expect(screen.getByText("67/100")).toBeInTheDocument();
  });

  it("renders an icon only for the perfect tier", () => {
    const { container: perfect } = render(<ScoreBadge percent={100} />);
    expect(perfect.querySelector("svg")).toBeInTheDocument();

    const { container: pass } = render(<ScoreBadge percent={60} />);
    expect(pass.querySelector("svg")).not.toBeInTheDocument();
  });
});
