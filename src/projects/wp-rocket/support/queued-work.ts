import type { FoundDbResidue } from "../../../common/wp/db-residue";

/**
 * The row WP Rocket's database optimization queues its work in: a background process
 * (`rocket_database_optimization`) stores each batch as `<process>_batch_<key>` and deletes it once
 * the batch has run. Its uninstall does not list the row, so removing WP Rocket while a batch is still
 * waiting (the Database tab's "Save Changes and Optimize" queues one, and the loopback request that
 * runs it may not have arrived) leaves it, whether the plugin was deleted from the screen or by path.
 */
export const QUEUED_BATCH_OPTION =
  /^rocket_database_optimization_batch_[0-9a-f]+$/;

/**
 * A sweep's finding without the rows of work still queued, for a removal that came while WP Rocket had
 * background work in flight: what is left is then the footprint minus work that had not run yet.
 *
 * @param found - what the sweep found.
 * @returns the same finding with the queued batches' option rows left out.
 */
export function withoutQueuedWork(found: FoundDbResidue): FoundDbResidue {
  return {
    ...found,
    options: found.options.filter((name) => !QUEUED_BATCH_OPTION.test(name)),
  };
}
