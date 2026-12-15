import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** WP Rocket's settings screen, relative to the site. */
export const SETTINGS_PATH = "/wp-admin/options-general.php?page=wprocket";

/**
 * The tabs of the licensed settings screen that carry on/off settings, in the order
 * {@link SettingsPage.enableAllSettings} visits them. Each id is the tab's `.wpr-Page` element and
 * its `#wpr-nav-<id>` link. `database` comes last: its "Save Changes and Optimize" button submits the
 * whole form, every earlier tab's change included.
 */
export const TOGGLE_TABS = [
  "advanced_cache",
  "preload",
  "file_optimization",
  "media",
  "addons",
  "heartbeat",
  "database",
] as const;

/** One of {@link TOGGLE_TABS}. */
export type ToggleTab = (typeof TOGGLE_TABS)[number];

/**
 * The text the advanced-rules fields are filled with: valid, harmless patterns, each in the shape its
 * field expects (URLs, cookie names, user-agent patterns, pages, query-string keys).
 */
export const ADVANCED_RULES = {
  cache_reject_uri: "/test\n/.*\n/test2",
  cache_reject_cookies: "woocommerce_items_in_cart",
  cache_reject_ua: "Mobile(.*)Safari(.*)",
  cache_purge_pages: "/hello-world/",
  cache_query_strings: "country",
} as const;

/** How long one action (a click, a fill) may wait for its element, in ms: Playwright's default is no limit. */
const ACTION_TIMEOUT_MS = 15_000;

/** The CNAME inputs the CDN tab shows; the model row the script clones from sits outside the list. */
const CNAME_ROWS =
  '#wpr-cnames-list input[name="wp_rocket_settings[cdn_cnames][]"]';

/** How many times a tab is swept for toggles a previous toggle revealed, before giving up. */
const MAX_PASSES = 5;

/** How long a saved form may take to come back with its notice, in ms (database tab: it optimizes). */
const SAVE_TIMEOUT_MS = 60_000;

/**
 * Page object for WP Rocket's licensed settings screen (`options-general.php?page=wprocket`).
 *
 * "Licensed" is the screen's own state: an unlicensed copy shows an activation form and none of the
 * tabs below ({@link SettingsPage.expectLicensed} tells the two apart). The markup is WP Rocket's
 * own, read from a 3.24.4 build on a cell under the suite's dummy licence — which renders every tab:
 *
 *  - The tabs are one form (`#wprocket_options`) of `.wpr-Page` panels, one visible at a time. Their
 *    links are `#wpr-nav-<tab>`, most inside a collapsible group (`.wpr-menuGroup`) that must be open
 *    for the link to be clickable.
 *  - Every switch is a hidden `<input type="checkbox">` with a visible `<label for>` that receives the
 *    click. A switch can be disabled (a feature the licence's account lacks, like Remove Unused CSS),
 *    or hidden until its parent switch is on (`wpr-field--children`).
 *  - A few switches raise a confirmation (`.wpr-fieldWarning`, e.g. "Activate combine JavaScript")
 *    that has to be accepted for the setting to take.
 *  - The submit button (`#wpr-options-submit`) is one for the whole form.
 *
 * Navigation is the caller's responsibility ({@link SettingsPage.goto}), so the object works against
 * any rendered DOM, as the locator contract spec uses it.
 */
export class SettingsPage {
  constructor(private readonly page: Page) {}

  /** The settings form every tab belongs to. */
  get form(): Locator {
    return this.page.locator("form#wprocket_options");
  }

  /** The notice WordPress shows once the form is saved. */
  get savedNotice(): Locator {
    return this.page.locator("#setting-error-settings_updated");
  }

  /** The panel of a tab. */
  tab(id: string): Locator {
    return this.page.locator(`.wpr-Page#${id}`);
  }

  /** Navigates to the settings screen. */
  async goto(): Promise<void> {
    await this.page.goto(SETTINGS_PATH);
  }

  /**
   * Asserts the licensed screen is shown: the settings form and its navigation are there, which an
   * unlicensed copy's activation screen has neither of.
   */
  async expectLicensed(): Promise<void> {
    await expect(this.form, "WP Rocket's settings form").toHaveCount(1);
    await expect(
      this.page.locator("#wpr-nav-dashboard"),
      "the licensed screen's navigation",
    ).toBeVisible();
  }

  /**
   * Opens a tab through its navigation link, opening the link's group first when it is collapsed.
   *
   * The page's own script opens the group of the current tab a moment after load, so the group's
   * state is retried until the link is clickable instead of read once.
   *
   * @param id - a tab's id (`media`, `file_optimization`, …).
   */
  async openTab(id: string): Promise<void> {
    const link = this.page.locator(`#wpr-nav-${id}`);
    const trigger = this.page.locator(
      `.wpr-menuGroup:has(#wpr-nav-${id}) > .wpr-menuGroup-trigger`,
    );
    await expect(async () => {
      if (!(await link.isVisible()) && (await trigger.count()) > 0) {
        await trigger.click({ timeout: ACTION_TIMEOUT_MS });
      }
      await expect(link).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 10_000 });
    await link.click({ timeout: ACTION_TIMEOUT_MS });
    await expect(this.tab(id), `the ${id} tab`).toBeVisible();
  }

  /**
   * Turns on every setting a tab offers that is not on yet, and returns the names it turned on.
   *
   * Only what {@link SettingsPage.pendingToggles} finds is touched. Turning one on can reveal more
   * (`wpr-field--children`), so the tab is swept again until a pass finds none.
   *
   * @param id - one of {@link TOGGLE_TABS}.
   * @returns the settings' names (`lazyload`, `minify_js`, …), in the order they were turned on.
   */
  async enableAllInTab(id: ToggleTab): Promise<readonly string[]> {
    await this.openTab(id);
    const turnedOn: string[] = [];
    for (let pass = 0; pass < MAX_PASSES; pass++) {
      const names = await this.pendingToggles(id);
      if (names.length === 0) break;
      for (const name of names) {
        await this.turnOn(name);
        turnedOn.push(name);
      }
    }
    return turnedOn;
  }

  /**
   * The settings of a shown tab a user could turn on right now: enabled, not on, named
   * (`wp_rocket_settings[<name>]`, not a list entry) and with a label that takes up room. The
   * exclusion checkboxes (`…_selected[]`) are choices of what to leave out of a feature, not features.
   *
   * @param id - the tab's id.
   * @returns the settings' names (`lazyload`, `minify_js`, …), in page order.
   */
  async pendingToggles(id: string): Promise<readonly string[]> {
    return this.tab(id)
      .locator('input[type="checkbox"]:not(:checked):not(:disabled)')
      .evaluateAll((inputs) =>
        inputs
          .filter((input): input is HTMLInputElement => {
            if (!(input instanceof HTMLInputElement) || input.id === "") {
              return false;
            }
            if (!input.name.startsWith("wp_rocket_settings[")) return false;
            if (input.name.endsWith("[]")) return false;
            const label = input.ownerDocument.querySelector(
              `label[for="${input.id}"]`,
            );
            return label instanceof HTMLElement && label.offsetParent !== null;
          })
          .map((input) => input.id),
      );
  }

  /**
   * Turns on every setting the licensed screen lets a user turn on, fills the advanced-rules fields,
   * adds a CNAME to the CDN, and saves with the Database tab's Save and Optimize — one submit for the
   * whole form. Starts from the screen ({@link SettingsPage.goto}), whatever tab it shows.
   *
   * @returns every setting's name that was turned on, the CDN's (`cdn`) included.
   */
  async enableAllSettings(): Promise<readonly string[]> {
    const turnedOn: string[] = [];
    await this.enableOwnCdn("test.example.com");
    turnedOn.push("cdn");
    for (const id of TOGGLE_TABS) {
      turnedOn.push(...(await this.enableAllInTab(id)));
      if (id === "advanced_cache") await this.fillAdvancedRules();
    }
    await this.saveAndOptimize();
    return turnedOn;
  }

  /** Fills the advanced-rules fields ({@link ADVANCED_RULES}) of the Advanced Rules tab. */
  async fillAdvancedRules(): Promise<void> {
    await this.openTab("advanced_cache");
    for (const [id, text] of Object.entries(ADVANCED_RULES)) {
      await this.page
        .locator(`textarea#${id}`)
        .fill(text, { timeout: ACTION_TIMEOUT_MS });
    }
  }

  /**
   * Switches the CDN tab to "Other CDN", adds one CNAME and turns the CDN on: the setting set that
   * needs no RocketCDN account.
   *
   * @param cname - the host to serve assets from.
   */
  async enableOwnCdn(cname: string): Promise<void> {
    await this.openTab("page_cdn");
    await this.page
      .locator("button[data-cdn-driver='your-own-cdn']")
      .click({ timeout: ACTION_TIMEOUT_MS });
    await expect(this.page.locator(".wpr-cdn-built-in.rocketcdn")).toBeHidden();
    // The list starts with one empty row the page's script builds from the hidden model.
    const rows = this.page.locator(CNAME_ROWS);
    if ((await rows.count()) === 0) {
      await this.page
        .getByRole("button", { name: "Add CNAME" })
        .click({ timeout: ACTION_TIMEOUT_MS });
    }
    await rows.first().fill(cname, { timeout: ACTION_TIMEOUT_MS });
    // The visible switch is the header's; its click saves the mode over REST and sets the hidden `cdn`.
    await this.turnOn("wpr-byocdn-toggle");
  }

  /** Saves the form, and asserts WordPress's "Settings saved." notice comes back. */
  async save(): Promise<void> {
    await this.submit(this.page.locator("#wpr-options-submit"));
  }

  /**
   * Saves the form with the Database tab's own button, which also starts the database optimization
   * (so the tab must be open), and asserts the notice comes back.
   */
  async saveAndOptimize(): Promise<void> {
    await this.submit(
      this.page.locator('input[name="wp_rocket_settings[submit_optimize]"]'),
    );
    await expect(
      this.page
        .getByText(/Database optimization process is (running|complete)/)
        .first(),
      "the database optimization the button starts",
    ).toBeVisible();
  }

  /** Clicks a submit button and waits for the saved form to come back with its notice. */
  private async submit(button: Locator): Promise<void> {
    await button.scrollIntoViewIfNeeded({ timeout: ACTION_TIMEOUT_MS });
    await button.click({ timeout: ACTION_TIMEOUT_MS });
    await expect(this.savedNotice, "the notice after saving").toBeVisible({
      timeout: SAVE_TIMEOUT_MS,
    });
  }

  /**
   * Clicks a switch and accepts the confirmation it may raise, then asserts the switch is on: the
   * input is the state, so a click that did not take fails here.
   *
   * The click goes to the switch's label, or to its `.wpr-radio` wrapper where the label has no box of
   * its own (the header switches draw their pill from the wrapper's pseudo-elements: a 0x0 label that
   * Playwright counts as not visible).
   */
  private async turnOn(id: string): Promise<void> {
    const input = this.page.locator(`input#${id}`);
    const label = this.page.locator(`label[for="${id}"]`);
    const hasBox = await label.evaluate(
      (element) => element.getBoundingClientRect().width > 0,
    );
    const proxy = hasBox
      ? label
      : this.page.locator(`.wpr-radio:has(input#${id})`);
    await proxy.click({ timeout: ACTION_TIMEOUT_MS });
    // A parent switch unchecks itself until the button of the warning right after its field is pressed.
    const warning = this.page.locator(
      `.wpr-field:has(input#${id}) + .wpr-fieldWarning button`,
    );
    if ((await warning.count()) > 0) {
      await warning.first().click({ timeout: ACTION_TIMEOUT_MS });
    }
    await expect(input, `the "${id}" setting`).toBeChecked();
  }
}
