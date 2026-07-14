import { afterEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { LanguageProvider, LOCALE_STORAGE_KEY } from "@/lib/i18n/context";
import HelpPage from "../page";

// `/help` is a client component reading `useT()` directly (docs/DESIGN.md
// §50.2) — every render here needs a `LanguageProvider` ancestor, same as the
// real root layout provides in production.
function renderHelp() {
  return render(
    <LanguageProvider>
      <HelpPage />
    </LanguageProvider>
  );
}

describe("HelpPage (/help)", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("renders without crashing, with all 4 sections present (vi default)", () => {
    renderHelp();

    expect(screen.getByRole("heading", { name: "Trợ giúp & Câu hỏi thường gặp" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Cách hoạt động" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tổng quan nội dung" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Câu hỏi thường gặp" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Mẹo nhanh" })).toBeInTheDocument();
  });

  it("explains the Planet 2 checkpoint gate correctly (checkpoint-prompt-structure on module 2.1.1)", () => {
    renderHelp();

    expect(screen.getByText(/Vì sao Hành Tinh 2 vẫn khoá/)).toBeInTheDocument();
    expect(screen.getByText(/checkpoint-prompt-structure/)).toBeInTheDocument();
    expect(screen.getByText(/2\.1\.1/)).toBeInTheDocument();
  });

  it("renders all 6 planets + 3 DLC packs in the overview section", () => {
    renderHelp();

    expect(screen.getByText(/Hành Tinh 1 —/)).toBeInTheDocument();
    expect(screen.getByText(/Hành Tinh 6 —/)).toBeInTheDocument();
    expect(screen.getByText(/DLC 1 —/)).toBeInTheDocument();
    expect(screen.getByText(/DLC 3 —/)).toBeInTheDocument();
  });

  it("re-renders in English when locale is 'en'", async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    renderHelp();

    expect(await screen.findByRole("heading", { name: "Help & FAQ" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "FAQ" })).toBeInTheDocument();
  });
});
