import { test, expect } from "@playwright/test";

import type { FoundDbResidue } from "../../../common/wp/db-residue";
import { QUEUED_BATCH_OPTION, withoutQueuedWork } from "./queued-work";

const FOUND: FoundDbResidue = {
  options: [
    "rocket_database_optimization_batch_a8ee4d3a4bad405b1f7923acb2ea6",
    "wp_rocket_settings",
    "rocket_database_optimization_process_lock",
  ],
  tables: ["wp_wpr_rocket_cache"],
  roles: [],
  capabilities: [
    { role: "administrator", capability: "rocket_manage_options" },
  ],
  cronEvents: [{ hook: "rocket_purge_time_event", time: 1, args: "[]" }],
};

test.describe("withoutQueuedWork", () => {
  test("drops the queued optimization batches and keeps every other row and kind", () => {
    expect(withoutQueuedWork(FOUND)).toEqual({
      ...FOUND,
      options: [
        "wp_rocket_settings",
        "rocket_database_optimization_process_lock",
      ],
    });
  });

  test("leaves a finding without queued work as it is", () => {
    const clean: FoundDbResidue = { ...FOUND, options: ["wp_rocket_settings"] };
    expect(withoutQueuedWork(clean)).toEqual(clean);
  });

  test("matches the batch row of the process by its hexadecimal key only", () => {
    expect(
      QUEUED_BATCH_OPTION.test("rocket_database_optimization_batch_1f"),
    ).toBe(true);
    expect(
      QUEUED_BATCH_OPTION.test("rocket_database_optimization_batch_"),
    ).toBe(false);
    expect(
      QUEUED_BATCH_OPTION.test("xrocket_database_optimization_batch_1f"),
    ).toBe(false);
    expect(
      QUEUED_BATCH_OPTION.test("rocket_critical_css_generation_batch_1f"),
    ).toBe(false);
  });
});
