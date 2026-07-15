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
  });

  it("defaults to 'md' scale / 'default' family highlighted when localStorage is empty", () => {
    renderBar();
    expect(screen.getByTestId("quickbar-font-scale-md")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("quickbar-font-family-default")).toHaveAttribute("aria-pressed", "true");
  });

  it("clicking a font-size button writes qe-font-scale to localStorage and sets data-font-scale on <html> immediately", async () => {
    renderBar();

    await userEvent.click(screen.getByTestId("quickbar-font-scale-lg"));

    expect(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe("lg");
    expect(document.documentElement.getAttribute("data-font-scale")).toBe("lg");
    expect(screen.getByTestId("quickbar-font-scale-lg")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("quickbar-font-scale-md")).toHaveAttribute("aria-pressed", "false");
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
