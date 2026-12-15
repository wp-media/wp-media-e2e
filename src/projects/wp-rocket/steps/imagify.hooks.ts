import { Before } from "../fixtures";
import { isPluginInstalled, uninstallPlugin } from "../../../common/wp/plugin";

/** The plugin WP Rocket's settings screen offers to install and integrates with when present. */
const IMAGIFY_SLUG = "imagify";

/**
 * Scenarios tagged `@requires-clean-imagify` start with Imagify off the site: with it present, WP Rocket
 * changes its settings screen and what it offers, so a result would depend on which cell it ran on.
 * Uninstalled (`uninstallPlugin` deactivates it first), and skipped, at the cost of one WP-CLI call,
 * on a site that does not have it.
 */
Before(
  { name: "remove Imagify", tags: "@requires-clean-imagify" },
  async ({ site }) => {
    if (await isPluginInstalled(site.transport, IMAGIFY_SLUG)) {
      await uninstallPlugin(site.transport, IMAGIFY_SLUG);
    }
  },
);
