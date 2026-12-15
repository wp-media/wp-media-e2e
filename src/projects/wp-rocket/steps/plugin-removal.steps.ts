import { expect } from "@playwright/test";

import { Given, Then, When } from "../fixtures";
import { WP_ROCKET_SITE_DB_RESIDUE } from "../support/db-residue";
import { withoutQueuedWork } from "../support/queued-work";
import {
  findSiteDbResidue,
  isEmptyDbResidue,
} from "../../../common/wp/db-residue";
import {
  describePluginDir,
  inspectPluginDir,
} from "../../../common/wp/plugin-dir";
import { isPluginInstalled } from "../../../common/wp/plugin";

/**
 * Steps for removing WP Rocket through wp-admin's Plugins screen, and for what that leaves.
 *
 * Deactivation is WP Rocket's own (`RemovalPage`: its modal), deletion is the generic Plugins page
 * object's. What the removal did is asked of the site, not read off the screen that did it: nothing at
 * the plugin's path, nothing of its database footprint. A fatal PHP logs on the way is caught by the
 * `@plugin` hooks' `debug.log` check after every scenario, so no step repeats it.
 */

/** WP Rocket's slug. The `@plugin` hooks install exactly this one. */
const SLUG = "wp-rocket";

/**
 * Installed but switched off, the state a user reaches Delete from: deactivated through the screen
 * (and its modal), as WordPress offers Delete only for an inactive plugin. The page object asserts the
 * outcome, so a deactivation that did not happen stops here.
 */
Given("WP Rocket is deactivated", async ({ site, plugins, removal }) => {
  await plugins.goto();
  await removal.deactivate();
  expect(
    await isPluginInstalled(site.transport, SLUG),
    "deactivating should leave the plugin installed",
  ).toBe(true);
});

/**
 * The user-facing removal: Deactivate (when it is active, through WP Rocket's modal), then Delete with
 * the confirmation WordPress raises. The generic page object waits for the slug's own request and
 * re-reads the reloaded screen.
 */
When(
  "I delete WP Rocket from the plugins screen",
  async ({ plugins, removal }) => {
    await plugins.goto();
    await removal.deactivate();
    await plugins.delete(SLUG);
  },
);

/** Nothing at the plugin's path, not merely nothing WordPress lists. */
Then("WP Rocket is no longer installed on the site", async ({ site }) => {
  const left = await inspectPluginDir(site.transport, SLUG);
  expect(
    left.kind,
    `the plugin's files should be gone from the site, but something is still at its path: ${
      left.kind === "absent" ? left.path : describePluginDir(left)
    }`,
  ).toBe("absent");
});

/**
 * What the uninstall WordPress ran on deletion should have cleared: the declared footprint (options,
 * tables, administrator capabilities, WP-Cron events), read with the sweep's own scan.
 */
Then(
  "the site holds nothing of WP Rocket in its database",
  async ({ site }) => {
    const found = await findSiteDbResidue(
      site.transport,
      WP_ROCKET_SITE_DB_RESIDUE,
    );
    expect(
      isEmptyDbResidue(found),
      `deleting the plugin should have cleared its database footprint, but the site still holds ${JSON.stringify(found)}`,
    ).toBe(true);
  },
);

/**
 * The same, for a removal that came while the settings turned on had queued background work (the
 * database optimization's batch): WP Rocket's uninstall does not clear the queue's rows, so they are
 * not held against it here, and only them (`withoutQueuedWork`).
 */
Then(
  "the site holds nothing of WP Rocket in its database but the work its settings had queued",
  async ({ site }) => {
    const found = withoutQueuedWork(
      await findSiteDbResidue(site.transport, WP_ROCKET_SITE_DB_RESIDUE),
    );
    expect(
      isEmptyDbResidue(found),
      `deleting the plugin should have cleared its database footprint, but the site still holds ${JSON.stringify(found)}`,
    ).toBe(true);
  },
);
