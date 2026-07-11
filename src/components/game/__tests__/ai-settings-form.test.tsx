import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const refreshMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

import { AiSettingsForm } from "../ai-settings-form";

describe("AiSettingsForm", () => {
  beforeEach(() => {
    refreshMock.mockReset();
  });

  it("shows the shared-key usage counter when the user has no BYOK key", () => {
    render(
      <AiSettingsForm
        initialConfigured={false}
        initialProvider={null}
        initialUsage={{ hasByok: false, usedCount: 4, quota: 20 }}
      />
    );
    expect(screen.getByTestId("ai-usage-display")).toHaveTextContent("4");
    expect(screen.getByTestId("ai-usage-display")).toHaveTextContent("20");
    expect(screen.getByTestId("ai-key-status")).toHaveTextContent("Chưa cấu hình");
  });

  it("shows 'đã cấu hình' + provider label and no usage counter when BYOK is configured", () => {
    render(
      <AiSettingsForm
        initialConfigured={true}
        initialProvider="gemini"
        initialUsage={{ hasByok: true, usedCount: 0, quota: 0 }}
      />
    );
    expect(screen.getByTestId("ai-key-status")).toHaveTextContent("Đã cấu hình");
    expect(screen.getByTestId("ai-key-status")).toHaveTextContent("Gemini");
    expect(screen.queryByTestId("ai-usage-display")).not.toBeInTheDocument();
  });

  it("PUTs the chosen provider + apiKey to /api/settings/ai-key on Save and refreshes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ configured: true, provider: "claude" }) }));
    render(
      <AiSettingsForm
        initialConfigured={false}
        initialProvider={null}
        initialUsage={{ hasByok: false, usedCount: 0, quota: 20 }}
      />
    );

    await userEvent.type(screen.getByPlaceholderText("sk-..."), "sk-real-key");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));

    expect(fetch).toHaveBeenCalledWith(
      "/api/settings/ai-key",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ provider: "claude", apiKey: "sk-real-key" }),
      })
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu API key riêng");
    expect(refreshMock).toHaveBeenCalled();
  });

  it("shows an error and does NOT call refresh when Save fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 400 }));
    render(
      <AiSettingsForm
        initialConfigured={false}
        initialProvider={null}
        initialUsage={{ hasByok: false, usedCount: 0, quota: 20 }}
      />
    );

    await userEvent.type(screen.getByPlaceholderText("sk-..."), "sk-real-key");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Không lưu được API key");
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it("DELETEs the BYOK key on 'Xoá' when configured, and disables it when not configured", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ configured: false, provider: null }) }));
    render(
      <AiSettingsForm
        initialConfigured={true}
        initialProvider="claude"
        initialUsage={{ hasByok: true, usedCount: 0, quota: 0 }}
      />
    );

    const clearButton = screen.getByRole("button", { name: /Xoá/ });
    expect(clearButton).toBeEnabled();
    await userEvent.click(clearButton);

    expect(fetch).toHaveBeenCalledWith("/api/settings/ai-key", expect.objectContaining({ method: "DELETE" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Đã xoá API key riêng");
  });

  it("disables the clear button when there's no BYOK key configured", () => {
    render(
      <AiSettingsForm
        initialConfigured={false}
        initialProvider={null}
        initialUsage={{ hasByok: false, usedCount: 0, quota: 20 }}
      />
    );
    expect(screen.getByRole("button", { name: /Xoá/ })).toBeDisabled();
  });

  it("redeems a code via POST /api/ai-usage/redeem and shows the grantsCalls message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ redeemed: true, grantsCalls: 15 }) }));
    render(
      <AiSettingsForm
        initialConfigured={false}
        initialProvider={null}
        initialUsage={{ hasByok: false, usedCount: 20, quota: 20 }}
      />
    );

    await userEvent.type(screen.getByPlaceholderText("Nhập mã"), "EXTEND1");
    await userEvent.click(screen.getByRole("button", { name: "Dùng mã" }));

    expect(fetch).toHaveBeenCalledWith(
      "/api/ai-usage/redeem",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ code: "EXTEND1" }) })
    );
    expect(await screen.findByRole("status")).toHaveTextContent("15");
    expect(refreshMock).toHaveBeenCalled();
  });

  it("shows a Vietnamese error message for CODE_ALREADY_REDEEMED", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "CODE_ALREADY_REDEEMED" }) })
    );
    render(
      <AiSettingsForm
        initialConfigured={false}
        initialProvider={null}
        initialUsage={{ hasByok: false, usedCount: 20, quota: 20 }}
      />
    );

    await userEvent.type(screen.getByPlaceholderText("Nhập mã"), "USED1");
    await userEvent.click(screen.getByRole("button", { name: "Dùng mã" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Mã đã được dùng.");
  });
});
