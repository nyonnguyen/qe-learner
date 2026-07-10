import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

import { TrackPicker } from "../track-picker";

describe("TrackPicker", () => {
  beforeEach(() => {
    pushMock.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ track: "A" }) })
    );
  });

  it("calls PATCH /api/user/track with the chosen track when Track A is selected", async () => {
    render(<TrackPicker mode="onboarding" />);

    await userEvent.click(screen.getByRole("button", { name: /Track A/ }));

    expect(fetch).toHaveBeenCalledWith(
      "/api/user/track",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ track: "A" }),
      })
    );
  });

  it("redirects to /map after saving in onboarding mode", async () => {
    render(<TrackPicker mode="onboarding" />);

    await userEvent.click(screen.getByRole("button", { name: /Track B/ }));

    expect(pushMock).toHaveBeenCalledWith("/map");
  });

  it("does NOT redirect in settings mode — shows an inline saved confirmation instead", async () => {
    render(<TrackPicker mode="settings" initialTrack="A" />);

    await userEvent.click(screen.getByRole("button", { name: /Track B/ }));

    expect(pushMock).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu lựa chọn track.");
  });

  it("shows an error message when the request fails, without crashing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    render(<TrackPicker mode="settings" />);

    await userEvent.click(screen.getByRole("button", { name: /Track A/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Không lưu được lựa chọn");
  });
});
