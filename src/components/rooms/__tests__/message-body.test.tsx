import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { MessageBody } from "../message-body";

describe("MessageBody", () => {
  it("renders basic markdown (bold + inline code)", () => {
    const { container } = render(<MessageBody body="**đậm** và `code`" />);
    expect(container.querySelector("strong")?.textContent).toBe("đậm");
    expect(container.querySelector("code")?.textContent).toBe("code");
  });

  it("auto-links a plain web URL", () => {
    render(<MessageBody body="tài liệu ở https://example.com/docs nhé" />);
    expect(screen.getByRole("link", { name: /example.com\/docs/ })).toHaveAttribute(
      "href",
      "https://example.com/docs"
    );
  });

  it("embeds the first YouTube link as an iframe with a nocookie src", () => {
    const { container } = render(<MessageBody body="xem https://youtu.be/dQw4w9WgXcQ" />);
    const iframe = container.querySelector("iframe");
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  });

  it("embeds at most ONE video per message (§59.5)", () => {
    const { container } = render(
      <MessageBody body="https://youtu.be/dQw4w9WgXcQ và https://vimeo.com/347119375" />
    );
    expect(container.querySelectorAll("iframe")).toHaveLength(1);
  });

  it("does not embed anything for a non-video link", () => {
    const { container } = render(<MessageBody body="https://example.com/docs" />);
    expect(container.querySelector("iframe")).not.toBeInTheDocument();
  });

  it("escapes raw HTML instead of executing it (no rehype-raw)", () => {
    const { container } = render(<MessageBody body={'<img src=x onerror="alert(1)">'} />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });

  it("strips a javascript: markdown link", () => {
    const { container } = render(<MessageBody body="[bấm đi](javascript:alert(1))" />);
    const anchor = container.querySelector("a");
    // react-markdown's default urlTransform drops the unsafe scheme.
    expect(anchor?.getAttribute("href") ?? "").not.toContain("javascript:");
  });
});
