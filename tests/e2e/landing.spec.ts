import { expect, test } from "@playwright/test";

// Smoke E2E — landing page (marketing, public) render đúng, không cần auth.
test("landing page shows the QE-Learner heading and CTA", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "QE-Learner" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Bắt đầu học" })).toBeVisible();
});
