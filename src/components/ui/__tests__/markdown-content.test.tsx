import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MarkdownContent } from "@/components/ui/markdown-content";

describe("MarkdownContent", () => {
  it("renders a heading and bold text as real elements, not literal markdown syntax", () => {
    render(<MarkdownContent text={"## Tiêu đề\n\nĐây là **quan trọng**."} />);

    expect(screen.getByRole("heading", { level: 2, name: "Tiêu đề" })).toBeInTheDocument();
    const strong = screen.getByText("quan trọng");
    expect(strong.tagName).toBe("STRONG");
    expect(screen.queryByText(/##/)).not.toBeInTheDocument();
  });

  it("renders a bullet list as <ul><li>", () => {
    render(<MarkdownContent text={"- một\n- hai"} />);

    const list = screen.getByRole("list");
    const items = screen.getAllByRole("listitem");
    expect(list.tagName).toBe("UL");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("một");
    expect(items[1]).toHaveTextContent("hai");
  });

  it("renders a GFM table as a real <table> (remark-gfm)", () => {
    render(<MarkdownContent text={"| Cột A | Cột B |\n| --- | --- |\n| 1 | 2 |"} />);

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Cột A" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1" })).toBeInTheDocument();
  });
});
