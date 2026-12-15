import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

import { renderFixture } from "./__fixtures__/render";
import { RemovalPage } from "./removal.page";
import { ADVANCED_RULES, SettingsPage, TOGGLE_TABS } from "./settings.page";

/**
 * **The locator contract for WP Rocket's pages: this suite is the version-drift alarm.**
 *
 * The fixtures under `__fixtures__/` are the markup of a real WP Rocket 3.24.4 (the `develop` build
 * the cells install), copied from a cell under the suite's dummy licence: the settings screen after
 * its script ran (`settings.html`, the content of the page, the licence's own hidden fields
 * included), and the Plugins screen's WP Rocket row with the deactivation modal (`plugins-row.html`).
 * Only the site's host, WordPress's nonces and the form's random cache keys were rewritten, and
 * scripts removed; nothing was edited to suit a locator. When a build changes the markup these fail
 * as one unit-test failure naming the locator, instead of a scatter of scenario timeouts.
 *
 * Counts, not visibility: the captures carry no stylesheet or script, so every element would look
 * visible or none would. The pending-toggle list is read with the tab shown (`revealTab`), as the
 * script would.
 */

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "__fixtures__");

const fixture = (name: string): string =>
  readFileSync(join(FIXTURES, name), "utf8");

const SETTINGS = fixture("settings.html");
const PLUGINS_ROW = fixture("plugins-row.html");

/** Shows one tab's panel, as opening it does: only its inline `display` is cleared. */
async function revealTab(page: Page, id: string): Promise<void> {
  await page.locator(`.wpr-Page#${id}`).evaluate((element: HTMLElement) => {
    element.style.display = "block";
  });
}

test.describe("SettingsPage — locator contract", () => {
  test.beforeEach(async ({ page }) => {
    await renderFixture(page, SETTINGS);
  });

  test("the licensed screen's form, navigation and submit buttons resolve", async ({
    page,
  }) => {
    const settings = new SettingsPage(page);
    await expect(settings.form).toHaveCount(1);
    await expect(page.locator("#wpr-nav-dashboard")).toHaveCount(1);
    await expect(page.locator("#wpr-options-submit")).toHaveCount(1);
    // The dummy licence's key is what makes the screen the licensed one.
    await expect(page.locator("input#consumer_key")).toHaveValue("E2EDUMMY");
  });

  test("every tab the enable-all flow visits has a panel and a navigation link", async ({
    page,
  }) => {
    const settings = new SettingsPage(page);
    for (const id of [...TOGGLE_TABS, "page_cdn"]) {
      await expect(settings.tab(id), `the ${id} panel`).toHaveCount(1);
      await expect(
        page.locator(`#wpr-nav-${id}`),
        `the ${id} link`,
      ).toHaveCount(1);
    }
  });

  test("a tab's links sit in a collapsible group whose trigger resolves", async ({
    page,
  }) => {
    for (const id of ["advanced_cache", "media", "database"]) {
      await expect(
        page.locator(
          `.wpr-menuGroup:has(#wpr-nav-${id}) > .wpr-menuGroup-trigger`,
        ),
        `the group of ${id}`,
      ).toHaveCount(1);
    }
    // The CDN link is top-level: no group, and the page object does not look for one.
    await expect(
      page.locator(
        ".wpr-menuGroup:has(#wpr-nav-page_cdn) > .wpr-menuGroup-trigger",
      ),
    ).toHaveCount(0);
  });

  test("the pending toggles of a tab are its enabled, unchecked, named switches", async ({
    page,
  }) => {
    const settings = new SettingsPage(page);
    await revealTab(page, "media");
    expect(await settings.pendingToggles("media")).toEqual(
      expect.arrayContaining([
        "lazyload",
        "lazyload_iframes",
        "image_dimensions",
        "host_fonts_locally",
      ]),
    );
    await revealTab(page, "file_optimization");
    const files = await settings.pendingToggles("file_optimization");
    // `minify_js` is on from the start; the exclusion choices (`…_selected[]`) are not features; and
    // Remove Unused CSS is disabled under the dummy licence.
    expect(files).toEqual(
      expect.arrayContaining([
        "defer_all_js",
        "delay_js",
        "minify_concatenate_js",
      ]),
    );
    expect(files).not.toContain("minify_js");
    expect(files).not.toContain("optimize_css_delivery");
    expect(files.every((name) => !name.includes("selected"))).toBe(true);
  });

  test("a switch that needs confirming is followed by its warning's button", async ({
    page,
  }) => {
    for (const id of ["minify_concatenate_js"]) {
      await expect(
        page.locator(`.wpr-field:has(input#${id}) + .wpr-fieldWarning button`),
      ).toHaveCount(1);
    }
  });

  test("the Database tab's Save and Optimize button and the advanced-rules fields resolve", async ({
    page,
  }) => {
    await expect(
      page.locator('input[name="wp_rocket_settings[submit_optimize]"]'),
    ).toHaveCount(1);
    for (const id of Object.keys(ADVANCED_RULES)) {
      await expect(page.locator(`textarea#${id}`), id).toHaveCount(1);
    }
  });

  test("the CDN tab's driver button, switch, CNAME list and CNAME model resolve", async ({
    page,
  }) => {
    await expect(
      page.locator("button[data-cdn-driver='your-own-cdn']"),
    ).toHaveCount(1);
    await expect(
      page.locator(".wpr-radio:has(input#wpr-byocdn-toggle)"),
    ).toHaveCount(1);
    await expect(page.locator("label[for='wpr-byocdn-toggle']")).toHaveCount(1);
    await expect(page.locator("#wpr-cnames-list")).toHaveCount(1);
    // The row the script clones lives beside the list, never in it.
    await expect(
      page.locator(
        '#wpr-cname-model input[name="wp_rocket_settings[cdn_cnames][]"]',
      ),
    ).toHaveCount(1);
    await expect(
      page.locator(
        '#wpr-cnames-list input[name="wp_rocket_settings[cdn_cnames][]"]',
      ),
    ).toHaveCount(0);
  });
});

test.describe("RemovalPage — locator contract", () => {
  test.beforeEach(async ({ page }) => {
    await renderFixture(page, PLUGINS_ROW);
  });

  test("the row's Deactivate link opens the modal it names", async ({
    page,
  }) => {
    const removal = new RemovalPage(page);
    await expect(removal.deactivateLink).toHaveCount(1);
    await expect(removal.deactivateLink).toHaveAttribute(
      "data-micromodal-trigger",
      "wpr-deactivation-modal",
    );
    await expect(removal.modal).toHaveCount(1);
  });

  test("the modal's plain-deactivation choice and Confirm button resolve", async ({
    page,
  }) => {
    const removal = new RemovalPage(page);
    await expect(removal.deactivateChoice).toHaveCount(1);
    await expect(
      page.locator("input#deactivate[value=deactivate]"),
    ).toHaveCount(1);
    await expect(removal.confirm).toHaveCount(1);
    await expect(removal.confirm).toHaveAttribute("value", "Confirm");
  });
});
