import { expect, test } from "@playwright/test";

// Regression test for the trustHost/0.0.0.0 bug (docs/lessons/LESSONS-LEARNED.md).
// Every other e2e spec drives dev-login via `page.request.post(...)` on the
// callback endpoint directly, then navigates manually afterward — that
// bypasses the exact bug that hit real users: `signIn()` (next-auth/react)
// does a real browser navigation and follows whatever Location the server
// sends back. Without AUTH_URL set, that Location was
// `http://0.0.0.0:<port>/map`, which no real browser can connect to. This
// test clicks the actual button and lets Playwright's browser follow the
// real redirect chain, the same way a real user's browser would.
test("clicking 'Dev login' follows the real redirect to a reachable app URL, not 0.0.0.0", async ({ page }) => {
  await page.goto("/auth/signin");

  await page.getByRole("button", { name: "Dev login (không cần OAuth)" }).click();

  // next-auth/react's Credentials signIn shows its own intermediate form
  // page first (no client-side email/name fields wired here), then submits
  // on to the callback. We only care that the browser ends up somewhere
  // reachable — assert it never lands on a 0.0.0.0 origin at any point.
  await page.waitForLoadState("networkidle");
  expect(page.url()).not.toContain("0.0.0.0");
});
