import { expect, test } from "@playwright/test";

import { devLoginFreshUser } from "./utils/dev-login";

// End-to-end: dev-login (fresh user) -> onboarding -> map -> planet (beta,
// order 2) -> play through fxb-1-1 -> fxb-1-2 (single quiz-mcq each, unlocks
// the Module Player fixture module fxb-2-1, level fx-beta-l2 — see
// src/content/__fixtures__/dev-content-graph.ts) -> play through fxb-2-1,
// which carries ONE of EACH P1a activity type (reading, quiz-mcq, flashcard,
// quiz-match, order-dnd, ep-partition, bva-boundary) -> summary screen shows
// session XP -> back on the planet page, fxb-2-1 is COMPLETED.
test.describe("Module Player — full activity chain (P1a fixture module)", () => {
  test("fresh user plays fxb-1-1, fxb-1-2, then the 7-activity-type fixture module to completion", async ({
    page,
  }) => {
    await devLoginFreshUser(page, "e2e-module");

    await page.goto("/map");
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("button", { name: /Track B/ }).click();
    await expect(page).toHaveURL(/\/map$/);

    // Planet order 2 (planet-fixture-beta) is the 2nd map node.
    const nodes = page.getByTestId("planet-node");
    await nodes.nth(1).getByRole("link").click();
    await expect(page).toHaveURL(/\/planet\/planet-fixture-beta$/);

    const moduleItems = page.getByTestId("module-list-item");
    await expect(moduleItems).toHaveCount(3);
    await expect(moduleItems.nth(0)).toHaveAttribute("data-status", "AVAILABLE"); // fxb-1-1
    await expect(moduleItems.nth(1)).toHaveAttribute("data-status", "LOCKED"); // fxb-1-2
    await expect(moduleItems.nth(2)).toHaveAttribute("data-status", "LOCKED"); // fxb-2-1

    // --- fxb-1-1: single quiz-mcq, answer correctly, reach summary -------
    await moduleItems.nth(0).click();
    await expect(page).toHaveURL(/\/module\/fxb-1-1$/);
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await expect(page.getByTestId("module-summary")).toBeVisible();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await expect(page).toHaveURL(/\/planet\/planet-fixture-beta$/);
    await expect(page.getByTestId("module-list-item").nth(0)).toHaveAttribute("data-status", "COMPLETED");
    await expect(page.getByTestId("module-list-item").nth(1)).toHaveAttribute("data-status", "AVAILABLE");

    // --- fxb-1-2: single quiz-mcq, answer correctly ------------------------
    await page.getByTestId("module-list-item").nth(1).click();
    await expect(page).toHaveURL(/\/module\/fxb-1-2$/);
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await expect(page).toHaveURL(/\/planet\/planet-fixture-beta$/);
    await expect(page.getByTestId("module-list-item").nth(2)).toHaveAttribute("data-status", "AVAILABLE"); // fxb-2-1 opened

    // --- fxb-2-1: one of every P1a activity type ---------------------------
    await page.getByTestId("module-list-item").nth(2).click();
    await expect(page).toHaveURL(/\/module\/fxb-2-1$/);

    // 1) reading
    await expect(page.getByText("Hoạt động 1/7")).toBeVisible();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // 2) quiz-mcq
    await expect(page.getByText("Hoạt động 2/7")).toBeVisible();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // 3) flashcard — flip the one card, then submit.
    await expect(page.getByText("Hoạt động 3/7")).toBeVisible();
    await page.getByText("[fixture] Thuật ngữ A").click();
    await page.getByRole("button", { name: "Hoàn thành" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // 4) quiz-match — 2 pairs, match each via <select> (keyboard-friendly, no drag).
    await expect(page.getByText("Hoạt động 4/7")).toBeVisible();
    await page
      .getByRole("combobox", { name: /Nguyên tắc A/ })
      .selectOption({ label: "[fixture] Định nghĩa A" });
    await page
      .getByRole("combobox", { name: /Nguyên tắc B/ })
      .selectOption({ label: "[fixture] Định nghĩa B" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // 5) order-dnd — 2 items, initial order reversed; fix via the ▲ button.
    await expect(page.getByText("Hoạt động 5/7")).toBeVisible();
    await page.getByRole("button", { name: /Di chuyển "\[fixture\] Bước 1.*" lên trên/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // 6) ep-partition — assign each value to its correct partition via <select>.
    await expect(page.getByText("Hoạt động 6/7")).toBeVisible();
    await page
      .getByRole("combobox", { name: /giá trị \[fixture\] 50/ })
      .selectOption({ label: "[fixture] Hợp lệ" });
    await page
      .getByRole("combobox", { name: /giá trị \[fixture\] 150/ })
      .selectOption({ label: "[fixture] Không hợp lệ" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // 7) bva-boundary — classify each boundary point via native radios.
    await expect(page.getByText("Hoạt động 7/7")).toBeVisible();
    const minGroup = page.getByRole("group", { name: /min \(18\)/ });
    await minGroup.getByLabel("Hợp lệ", { exact: true }).check();
    const minMinus1Group = page.getByRole("group", { name: /min-1 \(17\)/ });
    await minMinus1Group.getByLabel("Không hợp lệ").check();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();

    // --- Summary + back to planet: module is now COMPLETED -----------------
    const summary = page.getByTestId("module-summary");
    await expect(summary).toBeVisible();
    await expect(summary).toContainText("Hoàn thành module!");
    await expect(summary).toContainText("XP");

    await summary.getByRole("link", { name: "Tiếp tục" }).click();
    await expect(page).toHaveURL(/\/planet\/planet-fixture-beta$/);
    await expect(page.getByTestId("module-list-item").nth(2)).toHaveAttribute("data-status", "COMPLETED");

    // --- Profile (§15.4 DESIGN.md): completing fxb-1-1 + fxb-1-2 + fxb-2-1 is
    // EVERY module of planet-fixture-beta, so the planet-completion badge
    // ("badge-fixture-beta-complete", see src/content/__fixtures__/dev-content-graph.ts
    // + its matching devFixtureBadgeDefinitions entry) is now earned. Confirm
    // it shows as "Đã đạt" (not dimmed/locked) on /profile.
    await page.getByRole("link", { name: "Hồ sơ" }).click();
    await expect(page).toHaveURL(/\/profile$/);
    const earnedBadgeCard = page.getByTestId("badge-card").filter({ hasText: "Chinh phục Beta" });
    await expect(earnedBadgeCard).toHaveAttribute("data-earned", "true");
    await expect(earnedBadgeCard).toContainText("Đã đạt");
  });
});
