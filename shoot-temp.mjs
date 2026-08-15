import { chromium } from "@playwright/test";

const BASE = "http://localhost:3000";
const OUT = "/tmp/qe-shots";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

async function shot(name, url, opts = {}) {
  await page.goto(BASE + url, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(opts.wait ?? 800);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: opts.full ?? false });
  console.log(`${name}: ${url} -> ${page.url()}`);
}

await shot("01-landing", "/", { wait: 3800 });

// dev-login a fresh user through the real CSRF flow (same as tests/e2e/utils)
const email = "admin@qe-learner.local"; // dev-login only accepts ADMIN_EMAILS
const { csrfToken } = await (await page.request.get(BASE + "/api/auth/csrf")).json();
await page.request.post(BASE + "/api/auth/callback/dev-login", {
  form: { csrfToken, email, name: "Screenshot User", callbackUrl: "/map", json: "true" },
});

await shot("02-onboarding", "/onboarding");
await page.getByRole("button", { name: /Track A|Học nhanh|Chọn/ }).first().click().catch(() => {});
await page.waitForTimeout(1500);
await shot("03-map", "/map", { wait: 1200 });
// Navigate by URL rather than clicking: the Next dev-overlay portal sits on top
// of the map and intercepts pointer events in this headless run.
const slug = await page.locator('[data-testid="planet-node"][data-slug]:not([data-slug=""])').first().getAttribute("data-slug");
if (slug) {
  await shot("04-planet", `/planet/${slug}`, { wait: 1500 });
  const modLoc = page.locator('a[data-testid="module-list-item"][data-status="AVAILABLE"], a[data-testid="module-list-item"][data-status="IN_PROGRESS"], a[data-testid="module-list-item"][data-status="COMPLETED"]').first();
  const modHref = (await modLoc.count()) ? await modLoc.getAttribute("href") : null;
  if (modHref) await shot("05-module", modHref, { wait: 1500 });
  else console.log("no navigable module on this planet");
}
await shot("06-profile", "/profile", { wait: 800 });
await shot("07-settings", "/settings", { wait: 800 });
await shot("08-help", "/help", { wait: 500 });
await shot("09-dlc", "/dlc", { wait: 500 });
await shot("10-rooms", "/rooms", { wait: 800 });
await shot("11-admin", "/admin", { wait: 1200 });
await shot("12-notifications", "/notifications", { wait: 800 });

console.log("\nERRORS:", errors.length ? errors.slice(0, 10) : "none");
await browser.close();
