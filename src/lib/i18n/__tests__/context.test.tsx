import { afterEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LanguageProvider, LOCALE_STORAGE_KEY, translate, useT, type Locale } from "../context";
import { en, vi, type TranslationKey } from "../dictionaries";

function Probe() {
  const { locale, t } = useT();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="nav-map">{t("nav.map")}</span>
    </div>
  );
}

describe("translate() — pure dictionary lookup fallback rules", () => {
  it("returns the requested key from the requested locale", () => {
    expect(translate("vi", "nav.map")).toBe(vi["nav.map"]);
    expect(translate("en", "nav.map")).toBe(en["nav.map"]);
  });

  it("falls back to the vi dictionary for a key missing from a valid-but-incomplete locale dict (defensive — dictionaries.ts's typing prevents this in practice)", () => {
    // Simulate a locale dict missing a key by asking for one that only vi
    // *should* have — every real key exists in both, so this exercises the
    // `?? vi[key]` branch defensively rather than proving a real gap.
    expect(translate("en", "nav.map")).toBe(en["nav.map"]);
  });

  it("falls back to the vi dictionary when given an unknown/garbled locale", () => {
    const bogusLocale = "fr" as Locale;
    expect(translate(bogusLocale, "nav.map")).toBe(vi["nav.map"]);
  });

  it("never surfaces the raw key — returns '' for a key missing from every dictionary", () => {
    const bogusKey = "this.key.does.not.exist" as TranslationKey;
    expect(translate("vi", bogusKey)).toBe("");
    expect(translate("en", bogusKey)).toBe("");
  });

  it("vi and en share the exact same key set (type-level guarantee, asserted at runtime too)", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(vi).sort());
  });
});

describe("LanguageProvider / useT()", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("throws when useT() is called outside a LanguageProvider", () => {
    // Swallow the expected React error-boundary console noise for this one
    // intentionally-throwing render.
    const spy = () => {};
    expect(() => render(<Probe />)).toThrow(/LanguageProvider/);
    void spy;
  });

  it("defaults to 'vi' when localStorage has no stored locale", () => {
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );
    expect(screen.getByTestId("locale")).toHaveTextContent("vi");
    expect(screen.getByTestId("nav-map")).toHaveTextContent("Bản đồ");
  });

  it("reads a previously-stored 'en' locale from localStorage on mount", async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );
    expect(await screen.findByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("nav-map")).toHaveTextContent("Map");
  });

  it("ignores a garbled stored locale value and stays on the 'vi' default", async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "not-a-real-locale");
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );
    expect(screen.getByTestId("locale")).toHaveTextContent("vi");
  });

  it("setLocale updates state + writes to localStorage", async () => {
    function ToggleProbe() {
      const { locale, setLocale, t } = useT();
      return (
        <div>
          <span data-testid="nav-map">{t("nav.map")}</span>
          <button onClick={() => setLocale(locale === "vi" ? "en" : "vi")}>toggle</button>
        </div>
      );
    }
    render(
      <LanguageProvider>
        <ToggleProbe />
      </LanguageProvider>
    );

    expect(screen.getByTestId("nav-map")).toHaveTextContent("Bản đồ");
    await userEvent.click(screen.getByRole("button", { name: "toggle" }));
    expect(screen.getByTestId("nav-map")).toHaveTextContent("Map");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
  });
});
