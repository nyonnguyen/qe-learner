import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const useNotificationsMock = vi.fn();
const markReadMutate = vi.fn();
vi.mock("@/lib/api/social", () => ({
  useNotifications: () => useNotificationsMock(),
  useMarkNotificationRead: () => ({ mutate: markReadMutate }),
}));

import { LanguageProvider } from "@/lib/i18n/context";
import { NotificationList } from "../notification-list";

function renderList() {
  return render(
    <LanguageProvider>
      <NotificationList />
    </LanguageProvider>
  );
}

const BASE = { read: false, createdAt: "2026-07-25T10:00:00.000Z" };

describe("NotificationList", () => {
  beforeEach(() => {
    useNotificationsMock.mockReset();
    markReadMutate.mockReset();
  });

  it("renders a recommendation as a real link to the module (deep link — §59.4)", () => {
    useNotificationsMock.mockReturnValue({
      data: {
        unread: 1,
        notifications: [
          { ...BASE, id: "n1", type: "RECOMMENDATION", title: "Ôn lại EP", body: "Xem lại 1.2.1", linkHref: "/module/1.2.1" },
        ],
      },
    });
    renderList();

    const link = screen.getByRole("link", { name: /Ôn lại EP/ });
    expect(link).toHaveAttribute("href", "/module/1.2.1");
  });

  it("renders an unsafe href as plain text, never as a link", () => {
    useNotificationsMock.mockReturnValue({
      data: {
        unread: 1,
        notifications: [
          // A row like this should be impossible via the API, which validates on
          // write — this asserts the second (render-time) gate independently.
          { ...BASE, id: "n2", type: "ADMIN_MESSAGE", title: "Đọc cái này", body: "nội dung", linkHref: "javascript:alert(1)" },
        ],
      },
    });
    renderList();

    expect(screen.getByText("Đọc cái này")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("marks a single notification read when its link is opened", async () => {
    useNotificationsMock.mockReturnValue({
      data: {
        unread: 1,
        notifications: [
          { ...BASE, id: "n3", type: "RECOMMENDATION", title: "Gợi ý", body: "b", linkHref: "/module/2.1.1" },
        ],
      },
    });
    renderList();

    await userEvent.click(screen.getByRole("link", { name: /Gợi ý/ }));
    expect(markReadMutate).toHaveBeenCalledWith({ id: "n3" });
  });

  it("offers 'mark all read' only while something is unread", () => {
    useNotificationsMock.mockReturnValue({
      data: { unread: 0, notifications: [{ ...BASE, id: "n4", read: true, type: "SYSTEM", title: "Huy hiệu", body: "b", linkHref: null }] },
    });
    const { unmount } = renderList();
    expect(screen.queryByRole("button", { name: /Đánh dấu đã đọc tất cả/ })).not.toBeInTheDocument();
    unmount();

    useNotificationsMock.mockReturnValue({
      data: { unread: 2, notifications: [{ ...BASE, id: "n5", type: "SYSTEM", title: "Huy hiệu", body: "b", linkHref: null }] },
    });
    renderList();
    expect(screen.getByRole("button", { name: /Đánh dấu đã đọc tất cả/ })).toBeInTheDocument();
    expect(screen.getByText("2 thông báo chưa đọc")).toBeInTheDocument();
  });

  it("shows an empty state rather than a blank page", () => {
    useNotificationsMock.mockReturnValue({ data: { unread: 0, notifications: [] } });
    renderList();
    expect(screen.getByText("Bạn chưa có thông báo nào.")).toBeInTheDocument();
  });

  it("shows loading and error states", () => {
    useNotificationsMock.mockReturnValue({ isLoading: true });
    const { unmount } = renderList();
    expect(screen.getByText("Đang tải thông báo…")).toBeInTheDocument();
    unmount();

    useNotificationsMock.mockReturnValue({ isError: true });
    renderList();
    expect(screen.getByText(/Không tải được thông báo/)).toBeInTheDocument();
  });
});
