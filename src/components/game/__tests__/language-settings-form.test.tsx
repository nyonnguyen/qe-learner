import { afterEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LanguageProvider, LOCALE_STORAGE_KEY } from "@/lib/i18n/context";
import { LanguageSettingsForm } from "../language-settings-form";

describe("LanguageSettingsForm", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("highlights 'Tiếng Việt' by default and clicking 'English' writes qe-locale + re-renders in English", async () => {
    render(
      <LanguageProvider>
        <LanguageSettingsForm />
      </LanguageProvider>
    );

    expect(screen.getByTestId("language-vi")).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByTestId("language-en"));

    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(screen.getByTestId("language-en")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Language" })).toBeInTheDocument();
  });
});
