import type { Page } from "@playwright/test";

/**
 * Renders captured markup into `page`, hermetically: every request is aborted, so the captures'
 * links and images (WordPress's emoji, WP Rocket's assets) never leave the machine, and the wait is
 * `domcontentloaded`, the honest barrier for a spec that asserts on parsed DOM. The page is
 * render-only afterwards: its route matches every request, a navigation included.
 *
 * @param page - the page to render into.
 * @param html - the captured fixture.
 */
export async function renderFixture(page: Page, html: string): Promise<void> {
  await page.route("**/*", (route) => route.abort().catch(() => undefined));
  await page.setContent(html, { waitUntil: "domcontentloaded" });
}
