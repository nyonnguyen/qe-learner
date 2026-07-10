import { expect, test } from "@playwright/test";

import { devLoginFreshUser } from "./utils/dev-login";

// End-to-end: dev-login -> onboarding (first login, track unset) -> map
// (real GET /api/progress/state) -> planet page (real module status,
// including the checkpoint-gated "Foundation Alert" message).
//
// NOTE (assumption/flag, see docs/lessons + src/lib/game/unlock.ts assumption
// #2): for a completely fresh user, BOTH planet-fixture-alpha (order 1) AND
// planet-fixture-beta (order 2) are AVAILABLE — the unlock engine only gates
// WITHIN a planet, not across planets, so a non-coming-soon planet's first
// module is available by default regardless of other planets' state. This is
// pre-existing, already-QA-approved game engine behavior (not something this
// UI task changes) — the test asserts the REAL resulting behavior rather
// than "exactly one unlocked planet".
test.describe("Map + Planet — real progress state for a fresh user", () => {
  test("fresh user: dev-login -> onboarding -> map shows 6 planets with correct states -> planet page shows real module status", async ({
    page,
  }) => {
    await devLoginFreshUser(page, "e2e-map");

    await page.goto("/map");
    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByRole("heading", { name: "Chọn lộ trình học của bạn" })).toBeVisible();

    await page.getByRole("button", { name: /Track A/ }).click();
    await expect(page).toHaveURL(/\/map$/);

    const nodes = page.getByTestId("planet-node");
    await expect(nodes).toHaveCount(6);

    await expect(nodes.nth(0)).toHaveAttribute("data-status", "AVAILABLE");
    await expect(nodes.nth(1)).toHaveAttribute("data-status", "AVAILABLE");
    for (const index of [2, 3, 4, 5]) {
      await expect(nodes.nth(index)).toHaveAttribute("data-status", "COMING_SOON");
    }
    // Orders 3-6 are non-interactive (COMING_SOON) — no link inside.
    for (const index of [2, 3, 4, 5]) {
      await expect(nodes.nth(index).locator("a")).toHaveCount(0);
    }

    // Navigate into the first unlocked planet (order 1).
    await nodes.nth(0).getByRole("link").click();
    await expect(page).toHaveURL(/\/planet\/planet-fixture-alpha$/);

    const moduleItems = page.getByTestId("module-list-item");
    await expect(moduleItems).toHaveCount(4);

    // fxa-1-1: first module, no checkpoint -> AVAILABLE, navigable.
    await expect(moduleItems.nth(0)).toHaveAttribute("data-status", "AVAILABLE");
    // fxa-1-2: checkpoint-gated -> LOCKED + Foundation Alert message visible.
    await expect(moduleItems.nth(1)).toHaveAttribute("data-status", "LOCKED");
    await expect(page.getByTestId("foundation-alert")).toContainText("Checkpoint nền tảng");
    // fxa-2-1 / fxa-2-2: level 2, previous level not completed -> LOCKED.
    await expect(moduleItems.nth(2)).toHaveAttribute("data-status", "LOCKED");
    await expect(moduleItems.nth(3)).toHaveAttribute("data-status", "LOCKED");
  });

  test("unauthenticated visit to /planet/:slug still redirects to sign-in (route group didn't lose middleware protection)", async ({
    page,
  }) => {
    await page.goto("/planet/planet-fixture-alpha");
    await expect(page).toHaveURL(/\/auth\/signin\?callbackUrl=%2Fplanet%2Fplanet-fixture-alpha/);
  });
});
