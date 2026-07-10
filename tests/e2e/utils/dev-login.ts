import type { Page } from "@playwright/test";

/**
 * Log in as a brand-new dev-login user via the real Auth.js CSRF flow
 * (GET /api/auth/csrf -> POST /api/auth/callback/dev-login), the same
 * sequence used for manual verification in docs/PLAN.md's progress log.
 * Uses `page.request` (NOT the top-level `request` fixture) specifically
 * because it shares cookie storage with `page` — the session cookie set by
 * this POST is what makes the subsequent `page.goto(...)` calls
 * authenticated.
 *
 * A unique email per call guarantees a genuinely fresh account (unset
 * `track`, zero progress) — the default dev-login UI button (no email
 * field) always reuses the same "dev@qe-learner.local" account, which would
 * NOT be fresh across repeated test runs.
 */
export async function devLoginFreshUser(page: Page, emailPrefix: string): Promise<string> {
  const email = `${emailPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@qe-learner.local`;

  const csrfResponse = await page.request.get("/api/auth/csrf");
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };

  await page.request.post("/api/auth/callback/dev-login", {
    form: {
      csrfToken,
      email,
      name: "E2E Test User",
      callbackUrl: "/map",
      json: "true",
    },
  });

  return email;
}
