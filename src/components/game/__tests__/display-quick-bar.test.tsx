import { afterEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LanguageProvider } from "@/lib/i18n/context";
import { FONT_FAMILY_STORAGE_KEY, FONT_SCALE_STORAGE_KEY } from "../display-script";
import { DisplayQuickBar } from "../display-quick-bar";

function renderBar() {
  return render(
    <LanguageProvider>
      <DisplayQuickBar />
    </LanguageProvider>
  );
}

describe("DisplayQuickBar", () => {
  afterEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-font-scale");
    document.documentElement.removeAttribute("data-font-family");
    document.documentElement.style.fontSize = "";
  });

  it("defaults to 'md' scale / 'default' family highlighted when localStorage is empty", () => {
    renderBar();
    expect(screen.getByTestId("quickbar-font-scale-md")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("quickbar-font-family-default")).toHaveAttribute("aria-pressed", "true");
  });

  it("clicking a font-size button writes qe-font-scale to localStorage, sets data-font-scale, AND sets an inline font-size on <html> immediately", async () => {
    renderBar();

    await userEvent.click(screen.getByTestId("quickbar-font-scale-lg"));

    expect(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe("lg");
    expect(document.documentElement.getAttribute("data-font-scale")).toBe("lg");
    // Real Safari doesn't reliably recompute rem-based descendants from the
    // attribute-selector CSS rule alone (lesson [2026-07-15]) — the inline
    // style is the actual cross-browser enforcement, must be asserted here.
    expect(document.documentElement.style.fontSize).toBe("112.5%");
    expect(screen.getByTestId("quickbar-font-scale-lg")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("quickbar-font-scale-md")).toHaveAttribute("aria-pressed", "false");
  });

  it("clicking back to 'md' clears the inline font-size (back to the browser default)", async () => {
    renderBar();

    await userEvent.click(screen.getByTestId("quickbar-font-scale-xl"));
    expect(document.documentElement.style.fontSize).toBe("125%");

    await userEvent.click(screen.getByTestId("quickbar-font-scale-md"));
    expect(document.documentElement.style.fontSize).toBe("");
    expect(document.documentElement.getAttribute("data-font-scale")).toBe("md");
  });

  it("clicking the 'accessible' font-family pill writes qe-font-family and sets data-font-family on <html> immediately", async () => {
    renderBar();

    await userEvent.click(screen.getByTestId("quickbar-font-family-accessible"));

    expect(window.localStorage.getItem(FONT_FAMILY_STORAGE_KEY)).toBe("accessible");
    expect(document.documentElement.getAttribute("data-font-family")).toBe("accessible");
    expect(screen.getByTestId("quickbar-font-family-accessible")).toHaveAttribute("aria-pressed", "true");
  });

  it("reads a previously-stored 'xl' + 'accessible' preference from localStorage on mount", () => {
    window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, "xl");
    window.localStorage.setItem(FONT_FAMILY_STORAGE_KEY, "accessible");

    renderBar();

    expect(screen.getByTestId("quickbar-font-scale-xl")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("quickbar-font-family-accessible")).toHaveAttribute("aria-pressed", "true");
  });
});
