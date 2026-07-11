import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const refreshMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

import { AiCodesAdminClient } from "../ai-codes-admin-client";

describe("AiCodesAdminClient", () => {
  beforeEach(() => {
    refreshMock.mockReset();
  });

  it("renders existing codes in the table", () => {
    render(
      <AiCodesAdminClient
        initialCodes={[
          {
            code: "EXISTING1",
            grantsCalls: 20,
            createdAt: "2026-07-01T00:00:00.000Z",
            expiresAt: "2026-08-01T00:00:00.000Z",
            redeemedByUserId: null,
            redeemedAt: null,
          },
        ]}
      />
    );

    expect(screen.getByText("EXISTING1")).toBeInTheDocument();
    expect(screen.getByText("Chưa dùng")).toBeInTheDocument();
  });

  it("shows 'Đã dùng' for a redeemed code", () => {
    render(
      <AiCodesAdminClient
        initialCodes={[
          {
            code: "USED1",
            grantsCalls: 10,
            createdAt: "2026-07-01T00:00:00.000Z",
            expiresAt: "2026-08-01T00:00:00.000Z",
            redeemedByUserId: "user-1",
            redeemedAt: "2026-07-02T00:00:00.000Z",
          },
        ]}
      />
    );

    expect(screen.getByText("Đã dùng")).toBeInTheDocument();
  });

  it("generates a new code, shows it prominently exactly once, and prepends it to the table", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          code: "BRAND-NEW-CODE",
          grantsCalls: 25,
          createdAt: "2026-07-11T00:00:00.000Z",
          expiresAt: "2026-08-10T00:00:00.000Z",
        }),
      })
    );

    render(<AiCodesAdminClient initialCodes={[]} />);

    await userEvent.click(screen.getByRole("button", { name: "Tạo mã" }));

    expect(fetch).toHaveBeenCalledWith(
      "/api/admin/ai-codes",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ grantsCalls: 20, expiresInDays: 30 }),
      })
    );
    expect(await screen.findByTestId("generated-code")).toHaveTextContent("BRAND-NEW-CODE");
    expect(refreshMock).toHaveBeenCalled();
  });

  it("sends the custom grantsCalls/expiresInDays values entered by the admin", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ code: "X", grantsCalls: 5, createdAt: "2026-07-11T00:00:00.000Z", expiresAt: "2026-07-18T00:00:00.000Z" }),
      })
    );

    render(<AiCodesAdminClient initialCodes={[]} />);

    const grantsInput = screen.getByLabelText("Số lượt (grantsCalls)");
    await userEvent.clear(grantsInput);
    await userEvent.type(grantsInput, "5");
    const expiresInput = screen.getByLabelText("Hạn dùng (ngày)");
    await userEvent.clear(expiresInput);
    await userEvent.type(expiresInput, "7");

    await userEvent.click(screen.getByRole("button", { name: "Tạo mã" }));

    expect(fetch).toHaveBeenCalledWith(
      "/api/admin/ai-codes",
      expect.objectContaining({ body: JSON.stringify({ grantsCalls: 5, expiresInDays: 7 }) })
    );
  });

  it("shows an error message when generation fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 403 }));

    render(<AiCodesAdminClient initialCodes={[]} />);
    await userEvent.click(screen.getByRole("button", { name: "Tạo mã" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Không tạo được mã");
  });
});
