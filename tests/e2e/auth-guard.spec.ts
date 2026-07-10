import { expect, test } from "@playwright/test";

// Smoke E2E — middleware bảo vệ nhóm route (game): truy cập /map khi chưa
// đăng nhập phải bị redirect về /auth/signin (§8 DESIGN.md).
test("unauthenticated access to /map redirects to /auth/signin", async ({ page }) => {
  await page.goto("/map");

  await expect(page).toHaveURL(/\/auth\/signin\?callbackUrl=%2Fmap/);
  await expect(
    page.getByRole("button", { name: "Dev login (không cần OAuth)" })
  ).toBeVisible();
});
