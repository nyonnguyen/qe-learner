import { expect, test } from "@playwright/test";

import { devLoginFreshUser } from "./utils/dev-login";

// QA independent verification (2026-07-08) — docs/DESIGN.md §13.2 grading
// table, cross-checked against the ACTUAL rendered feedback on
// `/module/fxb-2-1` (not just reading the grader source). Deliberately feeds
// WRONG and PARTIAL answers (not just the happy-path "always correct" e2e
// dev already wrote) — Equivalence Partitioning: {fully correct, partially
// correct, fully wrong} per activity type, focused especially on
// `quiz-match` (dev flagged uncertainty about the leftId/rightId
// interpretation in docs/PLAN.md).
test.describe("Grading engine — correct/partial/wrong answers reflected in real UI feedback", () => {
  test("quiz-mcq: wrong option scores 0/100 and fails; retry with the correct option passes", async ({ page }) => {
    await devLoginFreshUser(page, "e2e-qa-grade-mcq");
    await page.goto("/map");
    await page.getByRole("button", { name: /Track A/ }).click();

    await page.goto("/module/fxb-1-1");
    await page.getByRole("radio", { name: /Wrong answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Chưa đạt\. Điểm: 0\/100\./)).toBeVisible();

    await page.getByRole("button", { name: "Làm lại" }).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
  });

  test("quiz-match: 1/2 correct pairs scores 50/100 and fails (§13.2 — leftId===rightId of same pair is correct)", async ({
    page,
  }) => {
    await devLoginFreshUser(page, "e2e-qa-grade-match");
    await page.goto("/map");
    await page.getByRole("button", { name: /Track B/ }).click();
    const nodes = page.getByTestId("planet-node");
    await nodes.nth(1).getByRole("link").click();
    const moduleItems = page.getByTestId("module-list-item");

    await moduleItems.nth(0).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByTestId("module-list-item").nth(1).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByTestId("module-list-item").nth(2).click();

    // reading
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    // quiz-mcq
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    // flashcard
    await page.getByText("[fixture] Thuật ngữ A").click();
    await page.getByRole("button", { name: "Hoàn thành" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // quiz-match: intentionally swap pair-2's definition to pair-1's — 1/2
    // correct == 50%, below the 70 passingScore => must fail.
    await expect(page.getByText("Hoạt động 4/7")).toBeVisible();
    await page.getByRole("combobox", { name: /Nguyên tắc A/ }).selectOption({ label: "[fixture] Định nghĩa A" });
    await page.getByRole("combobox", { name: /Nguyên tắc B/ }).selectOption({ label: "[fixture] Định nghĩa A" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Chưa đạt\. Điểm: 50\/100\./)).toBeVisible();

    // Retry: both correct now -> 100/100, passes.
    await page.getByRole("button", { name: "Làm lại" }).click();
    await page.getByRole("combobox", { name: /Nguyên tắc A/ }).selectOption({ label: "[fixture] Định nghĩa A" });
    await page.getByRole("combobox", { name: /Nguyên tắc B/ }).selectOption({ label: "[fixture] Định nghĩa B" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();

    // Sanity: BOTH pairs swapped to the WRONG counterpart (0/2 correct) -> 0.
    await page.getByRole("button", { name: "Làm lại" }).click();
    await page.getByRole("combobox", { name: /Nguyên tắc A/ }).selectOption({ label: "[fixture] Định nghĩa B" });
    await page.getByRole("combobox", { name: /Nguyên tắc B/ }).selectOption({ label: "[fixture] Định nghĩa A" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Chưa đạt\. Điểm: 0\/100\./)).toBeVisible();
  });

  test("order-dnd: submitting the (wrong) initial reversed order scores 0/100", async ({ page }) => {
    await devLoginFreshUser(page, "e2e-qa-grade-order");
    await page.goto("/map");
    await page.getByRole("button", { name: /Track B/ }).click();
    const nodes = page.getByTestId("planet-node");
    await nodes.nth(1).getByRole("link").click();
    const moduleItems = page.getByTestId("module-list-item");
    await moduleItems.nth(0).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByTestId("module-list-item").nth(1).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByTestId("module-list-item").nth(2).click();

    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByText("[fixture] Thuật ngữ A").click();
    await page.getByRole("button", { name: "Hoàn thành" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByRole("combobox", { name: /Nguyên tắc A/ }).selectOption({ label: "[fixture] Định nghĩa A" });
    await page.getByRole("combobox", { name: /Nguyên tắc B/ }).selectOption({ label: "[fixture] Định nghĩa B" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // order-dnd: submit WITHOUT touching ▲/▼ (initial order is reversed).
    await expect(page.getByText("Hoạt động 5/7")).toBeVisible();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Chưa đạt\. Điểm: 0\/100\./)).toBeVisible();
  });

  test("ep-partition: 1/2 correct scores 50/100; bva-boundary: 1/2 correct scores 50/100", async ({ page }) => {
    await devLoginFreshUser(page, "e2e-qa-grade-ep-bva");
    await page.goto("/map");
    await page.getByRole("button", { name: /Track B/ }).click();
    const nodes = page.getByTestId("planet-node");
    await nodes.nth(1).getByRole("link").click();
    const moduleItems = page.getByTestId("module-list-item");
    await moduleItems.nth(0).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByTestId("module-list-item").nth(1).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByTestId("module-list-item").nth(2).click();

    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByText("[fixture] Thuật ngữ A").click();
    await page.getByRole("button", { name: "Hoàn thành" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByRole("combobox", { name: /Nguyên tắc A/ }).selectOption({ label: "[fixture] Định nghĩa A" });
    await page.getByRole("combobox", { name: /Nguyên tắc B/ }).selectOption({ label: "[fixture] Định nghĩa B" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByRole("button", { name: /Di chuyển "\[fixture\] Bước 1.*" lên trên/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: \d+\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // ep-partition: v1 assigned correctly, v2 assigned WRONG partition.
    await expect(page.getByText("Hoạt động 6/7")).toBeVisible();
    await page.getByRole("combobox", { name: /giá trị \[fixture\] 50/ }).selectOption({ label: "[fixture] Hợp lệ" });
    await page.getByRole("combobox", { name: /giá trị \[fixture\] 150/ }).selectOption({ label: "[fixture] Hợp lệ" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Chưa đạt\. Điểm: 50\/100\./)).toBeVisible();
    await page.getByRole("button", { name: "Làm lại" }).click();
    await page.getByRole("combobox", { name: /giá trị \[fixture\] 50/ }).selectOption({ label: "[fixture] Hợp lệ" });
    await page
      .getByRole("combobox", { name: /giá trị \[fixture\] 150/ })
      .selectOption({ label: "[fixture] Không hợp lệ" });
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục" }).click();

    // bva-boundary: "min" (valid=true) marked correctly, "min-1" (valid=false)
    // marked WRONG (as valid) -> 1/2 correct = 50%.
    await expect(page.getByText("Hoạt động 7/7")).toBeVisible();
    const minGroup = page.getByRole("group", { name: /min \(18\)/ });
    await minGroup.getByLabel("Hợp lệ", { exact: true }).check();
    const minMinus1Group = page.getByRole("group", { name: /min-1 \(17\)/ });
    await minMinus1Group.getByLabel("Hợp lệ", { exact: true }).check();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Chưa đạt\. Điểm: 50\/100\./)).toBeVisible();

    await page.getByRole("button", { name: "Làm lại" }).click();
    await minGroup.getByLabel("Hợp lệ", { exact: true }).check();
    await minMinus1Group.getByLabel("Không hợp lệ").check();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();

    const summary = page.getByTestId("module-summary");
    await expect(summary).toContainText("Hoàn thành module!");
  });

  test("reading: submitting always scores 100/passed regardless — no way to fail it from the UI", async ({
    page,
  }) => {
    await devLoginFreshUser(page, "e2e-qa-grade-reading");
    await page.goto("/map");
    await page.getByRole("button", { name: /Track B/ }).click();
    const nodes = page.getByTestId("planet-node");
    await nodes.nth(1).getByRole("link").click();
    const moduleItems = page.getByTestId("module-list-item");
    await moduleItems.nth(0).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByTestId("module-list-item").nth(1).click();
    await page.getByRole("radio", { name: /Correct answer/ }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Xem tổng kết" }).click();
    await page.getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByTestId("module-list-item").nth(2).click();

    // Submit button is disabled until the checkbox is ticked (UI-level gate),
    // but once ticked, grading is unconditional 100/pass.
    await expect(page.getByRole("button", { name: "Tiếp tục" })).toBeDisabled();
    await page.getByRole("checkbox").check();
    await expect(page.getByRole("button", { name: "Tiếp tục" })).toBeEnabled();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await expect(page.getByText(/Đúng! Điểm: 100\/100/)).toBeVisible();
  });
});
