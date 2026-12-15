import { test, expect } from "@playwright/test";

import {
  normaliseOptionFragment,
  normaliseResidueCapability,
  normaliseResidueCronHook,
} from "../../../common/wp/db-residue";
import {
  WP_ROCKET_ADMIN_CAPABILITIES,
  WP_ROCKET_CRON_HOOKS,
  WP_ROCKET_OPTION_FRAGMENTS,
  WP_ROCKET_SITE_DB_RESIDUE,
} from "./db-residue";

/**
 * WP Rocket's database-footprint declaration, held to the sweep's own rules: a declaration the sweep
 * refuses would fail every `@plugin` scenario's Before hook, so it is caught here instead.
 */

test.describe("WP_ROCKET_SITE_DB_RESIDUE", () => {
  const fragments = (WP_ROCKET_SITE_DB_RESIDUE.optionsContaining ?? []).map(
    normaliseOptionFragment,
  );

  test("declares capabilities and WP-Cron hooks the sweep accepts as the plugin's own", () => {
    for (const capability of WP_ROCKET_SITE_DB_RESIDUE.capabilities ?? []) {
      expect(normaliseResidueCapability(capability, fragments)).toBe(
        capability,
      );
    }
    for (const hook of WP_ROCKET_SITE_DB_RESIDUE.cronHooks ?? []) {
      expect(normaliseResidueCronHook(hook, fragments)).toBe(hook);
    }
    expect(WP_ROCKET_SITE_DB_RESIDUE.capabilities).toEqual(
      WP_ROCKET_ADMIN_CAPABILITIES,
    );
  });

  // `WPRocketUninstall::$events` at 3.24.4; its deactivation clears only some of them.
  test("declares the 19 WP-Cron hooks its uninstall clears, once each", () => {
    expect(WP_ROCKET_SITE_DB_RESIDUE.cronHooks).toEqual(WP_ROCKET_CRON_HOOKS);
    expect(WP_ROCKET_CRON_HOOKS).toHaveLength(19);
    expect(new Set(WP_ROCKET_CRON_HOOKS).size).toBe(19);
  });

  // The hooks no existing family covers carry their full name as a fragment, so the option sweep
  // widens by those names and nothing else.
  test("covers a hook no family fragment matches by its full name, and never Action Scheduler's own runner", () => {
    for (const hook of [
      "rocket_cache_dir_size_check",
      "rocket_cron_deactivate_cloudflare_devmode",
      "rocket_remove_saas_failed_jobs",
      "action_scheduler_run_queue_rucss",
      "rocket_update_dynamic_lists",
      "rocket_cron_refresh_trial_customer_data",
    ]) {
      expect(WP_ROCKET_OPTION_FRAGMENTS).toContain(hook);
    }
    // Action Scheduler's own runner hook, shared with other plugins, is never one of ours.
    expect(WP_ROCKET_CRON_HOOKS).not.toContain("action_scheduler_run_queue");
    expect(WP_ROCKET_OPTION_FRAGMENTS).not.toContain(
      "action_scheduler_run_queue",
    );
  });
});
