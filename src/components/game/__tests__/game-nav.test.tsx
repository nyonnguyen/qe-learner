import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/map",
}));

const signOutMock = vi.fn();
vi.mock("next-auth/react", () => ({
  signOut: (...args: unknown[]) => signOutMock(...args),
}));

const useProgressStateMock = vi.fn();
vi.mock("@/lib/api/progress-state", () => ({
  useProgressState: () => useProgressStateMock(),
}));

import { LanguageProvider } from "@/lib/i18n/context";
import { GameNav } from "../game-nav";

// `GameNav` now reads labels via `useT()` (docs/DESIGN.md §50.3) — every
// render needs a `LanguageProvider` ancestor, same as the real root layout.
function renderNav() {
  return render(
    <LanguageProvider>
      <GameNav />
    </LanguageProvider>
  );
}

describe("GameNav", () => {
  it("keeps the existing nav links (Bản đồ, Cài đặt), ThemeToggle, and Đăng xuất — no regression from adding the XP bar/profile link", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    renderNav();

    expect(screen.getByRole("link", { name: /Bản đồ/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Cài đặt/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Đăng xuất/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Chuyển sang giao diện/ })).toBeInTheDocument();
  });

  it("adds a 'Hồ sơ' link to /profile (§15.4 DESIGN.md)", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    renderNav();

    const profileLink = screen.getByRole("link", { name: /Hồ sơ/ });
    expect(profileLink).toHaveAttribute("href", "/profile");
  });

  it("adds a 'Trợ giúp' link to /help (docs/DESIGN.md §50.2)", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    renderNav();

    const helpLink = screen.getByRole("link", { name: /Trợ giúp/ });
    expect(helpLink).toHaveAttribute("href", "/help");
  });

  it("renders the LanguageToggle (vi default → shows 'EN' to switch)", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    renderNav();

    expect(screen.getByRole("button", { name: /Switch to English/ })).toBeInTheDocument();
  });

  it("does not render the XP bar while progress state hasn't loaded yet", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    renderNav();

    expect(screen.queryByTestId("xp-bar")).not.toBeInTheDocument();
  });

  it("renders the XP bar once progress state is loaded", () => {
    useProgressStateMock.mockReturnValue({ data: { xp: 250, track: "A", moduleStatus: {}, badges: [], checkpoints: {} } });
    renderNav();

    expect(screen.getByTestId("xp-bar")).toBeInTheDocument();
    expect(screen.getByText("250 XP")).toBeInTheDocument();
  });
});
