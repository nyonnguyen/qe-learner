import { afterEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LanguageProvider, LOCALE_STORAGE_KEY } from "@/lib/i18n/context";
import { LanguageToggle } from "../language-toggle";

describe("LanguageToggle", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("defaults to showing 'EN' (current locale vi, click to switch to English)", () => {
    render(
      <LanguageProvider>
        <LanguageToggle />
      </LanguageProvider>
    );
    expect(screen.getByRole("button", { name: "Switch to English" })).toHaveTextContent("EN");
  });

  it("clicking toggles locale to 'en' and writes qe-locale to localStorage", async () => {
    render(
      <LanguageProvider>
        <LanguageToggle />
      </LanguageProvider>
    );

    await userEvent.click(screen.getByRole("button", { name: "Switch to English" }));

    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(screen.getByRole("button", { name: "Chuyển sang tiếng Việt" })).toHaveTextContent("VI");
  });

  it("clicking twice toggles back to 'vi' and writes qe-locale accordingly", async () => {
    render(
      <LanguageProvider>
        <LanguageToggle />
      </LanguageProvider>
    );

    const button = () => screen.getByRole("button");
    await userEvent.click(button());
    await userEvent.click(button());

    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("vi");
    expect(button()).toHaveTextContent("EN");
  });
});
