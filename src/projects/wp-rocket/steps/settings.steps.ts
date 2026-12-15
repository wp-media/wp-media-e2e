import { expect } from "@playwright/test";

import { Given, Then, When } from "../fixtures";
import { getOptionJson } from "../../../common/wp/options";
import { describeFootprint } from "../support/footprint";
import { expectedStorage } from "../support/settings-readback";
import type { SettingsPage } from "../pages/settings.page";

/**
 * Steps for WP Rocket's settings screen: turning every setting on, and what the site does with it.
 *
 * The screen is driven as a user drives it (tabs, switches, the save button); that the settings took
 * is read back from the site's `wp_rocket_settings` option, never from the screen that saved them.
 */

/**
 * Turns every setting on from the licensed screen and remembers which, for the steps that follow.
 *
 * @param settings - the settings screen's page object.
 * @param turnedOn - the scenario's record of what was turned on.
 */
async function turnEverythingOn(
  settings: SettingsPage,
  turnedOn: { names: readonly string[] },
): Promise<void> {
  await settings.goto();
  await settings.expectLicensed();
  turnedOn.names = await settings.enableAllSettings();
}

When("I turn on every WP Rocket setting", async ({ settings, turnedOn }) => {
  await turnEverythingOn(settings, turnedOn);
});

Given(
  "every WP Rocket setting is turned on",
  async ({ settings, turnedOn }) => {
    await turnEverythingOn(settings, turnedOn);
  },
);

/**
 * The settings turned on are the ones stored on, bar what WP Rocket reconciles on save
 * (`expectedStorage`): those it stores off, and the step says so rather than skipping them.
 */
Then(
  "WP Rocket's settings hold every setting that was turned on",
  async ({ site, turnedOn }) => {
    expect(
      turnedOn.names.length,
      "a setting was turned on, or this step has nothing to read back",
    ).toBeGreaterThan(0);
    const stored = await getOptionJson<Record<string, unknown>>(
      site.transport,
      "wp_rocket_settings",
    );
    expect(stored, "the wp_rocket_settings option").toBeDefined();
    const expected = expectedStorage(turnedOn.names);
    expect(
      expected.on.filter((name) => !stored?.[name]),
      "settings turned on in the screen but not stored on",
    ).toEqual([]);
    expect(
      expected.forcedOff.filter((name) => stored?.[name]),
      "settings WP Rocket turns off on save, stored on",
    ).toEqual([]);
  },
);

/**
 * The site after the save, as the public meets it: a 200 carrying WP Rocket's footprint. A critical
 * error page (what a fatal in a newly-enabled optimization renders) has neither the status nor a
 * footprint, since WP Rocket writes its comment into the page it processed.
 */
Then(
  "an anonymous visitor's home page is served with WP Rocket's footprint",
  async ({ visitor }) => {
    const visit = await visitor.open("/");
    expect(visit.status, "the home page's status").toBe(200);
    expect(
      visit.footprint.kind,
      `the home page should be handled by WP Rocket, but has ${describeFootprint(visit.footprint)}; it ends ${JSON.stringify(visit.ending)}`,
    ).toMatch(/^(?:generated|cached)$/);
  },
);
