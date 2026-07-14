import { afterEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LanguageProvider } from "@/lib/i18n/context";
import { FONT_FAMILY_STORAGE_KEY, FONT_SCALE_STORAGE_KEY } from "../display-script";
import { DisplaySettingsForm } from "../display-settings-form";

function renderForm() {
  return render(
    <LanguageProvider>
      <DisplaySettingsForm />
    </LanguageProvider>
  );
}

describe("DisplaySettingsForm", () => {
  afterEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-font-scale");
    document.documentElement.removeAttribute("data-font-family");
  });

  it("defaults to 'md' scale / 'default' family highlighted when localStorage is empty", () => {
    renderForm();
    expect(screen.getByTestId("font-scale-md")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("font-family-default")).toHaveAttribute("aria-pressed", "true");
  });

  it("clicking a font-size button writes qe-font-scale to localStorage and sets data-font-scale on <html>", async () => {
    renderForm();

    await userEvent.click(screen.getByTestId("font-scale-lg"));

    expect(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)).toBe("lg");
    expect(document.documentElement.getAttribute("data-font-scale")).toBe("lg");
    expect(screen.getByTestId("font-scale-lg")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("font-scale-md")).toHaveAttribute("aria-pressed", "false");
  });

  it("clicking the 'accessible' font-family pill writes qe-font-family and sets data-font-family on <html>", async () => {
    renderForm();

    await userEvent.click(screen.getByTestId("font-family-accessible"));

    expect(window.localStorage.getItem(FONT_FAMILY_STORAGE_KEY)).toBe("accessible");
    expect(document.documentElement.getAttribute("data-font-family")).toBe("accessible");
    expect(screen.getByTestId("font-family-accessible")).toHaveAttribute("aria-pressed", "true");
  });

  it("reads a previously-stored 'xl' + 'accessible' preference from localStorage on mount", () => {
    window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, "xl");
    window.localStorage.setItem(FONT_FAMILY_STORAGE_KEY, "accessible");

    renderForm();

    expect(screen.getByTestId("font-scale-xl")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("font-family-accessible")).toHaveAttribute("aria-pressed", "true");
  });
});
