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

import { GameNav } from "../game-nav";

describe("GameNav", () => {
  it("keeps the existing nav links (Bản đồ, Cài đặt), ThemeToggle, and Đăng xuất — no regression from adding the XP bar/profile link", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    render(<GameNav />);

    expect(screen.getByRole("link", { name: /Bản đồ/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Cài đặt/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Đăng xuất/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Chuyển sang giao diện/ })).toBeInTheDocument();
  });

  it("adds a 'Hồ sơ' link to /profile (§15.4 DESIGN.md)", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    render(<GameNav />);

    const profileLink = screen.getByRole("link", { name: /Hồ sơ/ });
    expect(profileLink).toHaveAttribute("href", "/profile");
  });

  it("does not render the XP bar while progress state hasn't loaded yet", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    render(<GameNav />);

    expect(screen.queryByTestId("xp-bar")).not.toBeInTheDocument();
  });

  it("renders the XP bar once progress state is loaded", () => {
    useProgressStateMock.mockReturnValue({ data: { xp: 250, track: "A", moduleStatus: {}, badges: [], checkpoints: {} } });
    render(<GameNav />);

    expect(screen.getByTestId("xp-bar")).toBeInTheDocument();
    expect(screen.getByText("250 XP")).toBeInTheDocument();
  });
});
