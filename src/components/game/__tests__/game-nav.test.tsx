import { beforeEach, describe, expect, it, vi } from "vitest";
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

// `GameNav` also mounts the app-wide heartbeat (docs/DESIGN.md §59.3) —
// mocked here so nav tests need no QueryClientProvider and no fake timers.
const useHeartbeatMock = vi.fn();
vi.mock("@/lib/api/social", () => ({
  useHeartbeat: () => useHeartbeatMock(),
}));

import { LanguageProvider } from "@/lib/i18n/context";
import { GameNav } from "../game-nav";

// `GameNav` now reads labels via `useT()` (docs/DESIGN.md §50.3) — every
// render needs a `LanguageProvider` ancestor, same as the real root layout.
function renderNav(props: { isAdmin?: boolean } = {}) {
  return render(
    <LanguageProvider>
      <GameNav {...props} />
    </LanguageProvider>
  );
}

describe("GameNav", () => {
  beforeEach(() => {
    useHeartbeatMock.mockReturnValue({ data: { unreadNotifications: 0, rooms: [] } });
  });

  it("keeps the existing nav links (Bản đồ, Cài đặt) and Đăng xuất — no regression from adding the XP bar/profile link", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    renderNav();

    expect(screen.getByRole("link", { name: /Bản đồ/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Cài đặt/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Đăng xuất/ })).toBeInTheDocument();
  });

  // The app is dark-only since the board re-theme (docs/DESIGN.md §60): there is
  // no light mode left to switch to, so the toggle this test used to assert on is
  // gone on purpose. Asserted as an absence so re-adding a theme control has to
  // be a deliberate decision rather than an accident.
  it("renders no theme toggle (dark-only app, §60)", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    renderNav();

    expect(screen.queryByRole("button", { name: /Chuyển sang giao diện/ })).not.toBeInTheDocument();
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
// --- Lớp xã hội §59.7 ---------------------------------------------------
  it("adds Thông báo + Nhóm thảo luận links for every learner", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    renderNav();

    expect(screen.getByRole("link", { name: /Thông báo/ })).toHaveAttribute("href", "/notifications");
    expect(screen.getByRole("link", { name: /Nhóm thảo luận/ })).toHaveAttribute("href", "/rooms");
  });

  it("shows the unread notification count in the accessible name and as a badge", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    useHeartbeatMock.mockReturnValue({ data: { unreadNotifications: 3, rooms: [] } });
    renderNav();

    expect(screen.getByRole("link", { name: "Thông báo (3)" })).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("blinks the rooms link only when there are unread messages (§59.5)", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    useHeartbeatMock.mockReturnValue({ data: { unreadNotifications: 0, rooms: [{ id: "r1", name: "Nhóm 1", unread: 2 }] } });
    const { unmount } = renderNav();

    const blinking = screen.getByRole("link", { name: "Nhóm thảo luận (2)" });
    expect(blinking.className).toContain("qe-blink");
    unmount();

    useHeartbeatMock.mockReturnValue({ data: { unreadNotifications: 0, rooms: [{ id: "r1", name: "Nhóm 1", unread: 0 }] } });
    renderNav();
    expect(screen.getByRole("link", { name: "Nhóm thảo luận" }).className).not.toContain("qe-blink");
  });

  it("shows the Admin link only when isAdmin is true", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    const { unmount } = renderNav();
    expect(screen.queryByRole("link", { name: /Admin/ })).not.toBeInTheDocument();
    unmount();

    renderNav({ isAdmin: true });
    expect(screen.getByRole("link", { name: /Admin/ })).toHaveAttribute("href", "/admin");
  });

  it("survives a failed heartbeat (undefined data) without crashing the nav", () => {
    useProgressStateMock.mockReturnValue({ data: undefined });
    useHeartbeatMock.mockReturnValue({ data: undefined });
    renderNav();

    expect(screen.getByRole("link", { name: "Thông báo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nhóm thảo luận" })).toBeInTheDocument();
  });
});
