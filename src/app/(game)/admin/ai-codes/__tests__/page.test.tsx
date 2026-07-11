import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const auth = vi.fn();
const aiExtensionCodeFindMany = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  prisma: { aiExtensionCode: { findMany: (...args: unknown[]) => aiExtensionCodeFindMany(...args) } },
}));
vi.mock("../ai-codes-admin-client", () => ({
  AiCodesAdminClient: ({ initialCodes }: { initialCodes: unknown[] }) => (
    <div data-testid="admin-client">{initialCodes.length} codes</div>
  ),
}));

const ORIGINAL_ADMIN_EMAILS = process.env.ADMIN_EMAILS;

describe("AiCodesAdminPage", () => {
  beforeEach(() => {
    auth.mockReset();
    aiExtensionCodeFindMany.mockReset();
    process.env.ADMIN_EMAILS = "admin@example.com";
  });

  afterEach(() => {
    process.env.ADMIN_EMAILS = ORIGINAL_ADMIN_EMAILS;
  });

  it("renders a 'cần đăng nhập' message when there's no session", async () => {
    auth.mockResolvedValueOnce(null);
    const { default: AiCodesAdminPage } = await import("../page");
    render(await AiCodesAdminPage());
    expect(screen.getByText(/cần đăng nhập/i)).toBeInTheDocument();
    expect(aiExtensionCodeFindMany).not.toHaveBeenCalled();
  });

  it("renders 'Không có quyền truy cập' for a signed-in non-admin", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1", email: "not-admin@example.com" } });
    const { default: AiCodesAdminPage } = await import("../page");
    render(await AiCodesAdminPage());
    expect(screen.getByText("Không có quyền truy cập.")).toBeInTheDocument();
    expect(aiExtensionCodeFindMany).not.toHaveBeenCalled();
  });

  it("renders the admin client with the code list for an admin", async () => {
    auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
    aiExtensionCodeFindMany.mockResolvedValueOnce([
      {
        code: "A",
        grantsCalls: 10,
        createdByUserId: "admin-1",
        createdAt: new Date("2026-07-01T00:00:00Z"),
        expiresAt: new Date("2026-08-01T00:00:00Z"),
        redeemedByUserId: null,
        redeemedAt: null,
      },
    ]);

    const { default: AiCodesAdminPage } = await import("../page");
    render(await AiCodesAdminPage());

    expect(await screen.findByTestId("admin-client")).toHaveTextContent("1 codes");
  });
});
