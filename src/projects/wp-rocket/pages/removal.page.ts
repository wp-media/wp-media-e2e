import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { PluginDeactivationFailedError } from "../../../common/wp/errors";
import { WP_ROCKET_SLUG } from "../support/deactivation";

/**
 * Page object for taking WP Rocket off a site from the Plugins screen: the part of the flow that is
 * WP Rocket's own. The generic one (`common/pages/plugins.page.ts`) does the rest — it deletes the
 * plugin once it is inactive.
 *
 * What WP Rocket changes is deactivation. Its row's Deactivate link (`#deactivate-wp-rocket`) opens a
 * "Facing an issue?" modal (`#wpr-deactivation-modal`) instead of navigating, offering Safe Mode or a
 * plain deactivation; the choice is posted to `admin-post.php`, which deactivates and comes back to
 * the Plugins screen. The modal is not shown while its snooze is on (an option or a transient WP
 * Rocket's uninstall deletes), and then the link navigates at once as for any plugin: both shapes are
 * handled, as a user meets either.
 */
export class RemovalPage {
  constructor(private readonly page: Page) {}

  /** The modal WP Rocket opens on Deactivate. */
  get modal(): Locator {
    return this.page.locator("#wpr-deactivation-modal");
  }

  /** The modal while it is open: its `is-open` class is what the page's script sets. */
  private get openModal(): Locator {
    return this.page.locator("#wpr-deactivation-modal.is-open");
  }

  /** The modal's "No, deactivate and snooze this message" choice. */
  get deactivateChoice(): Locator {
    return this.modal.locator("label[for=deactivate]");
  }

  /** The modal's Confirm button. */
  get confirm(): Locator {
    return this.modal.locator("input.wpr-modal-confirm");
  }

  /** WP Rocket's Deactivate link on the Plugins screen. */
  get deactivateLink(): Locator {
    return this.page.locator(`#deactivate-${WP_ROCKET_SLUG}`);
  }

  /**
   * Deactivates WP Rocket through the Plugins screen the way a user does: Deactivate, then the
   * modal's plain deactivation when it opens, and asserts the row offers Activate afterwards.
   *
   * Which of the two happens is read from the page: the modal's open state or the Activate link.
   * A no-op when WP Rocket is already inactive.
   *
   * @param options.timeout - budget for the outcome, in ms.
   * @throws {@link PluginDeactivationFailedError} if the Activate link never appears.
   */
  async deactivate(options: { timeout?: number } = {}): Promise<void> {
    const timeout = options.timeout ?? 15_000;
    const activate = this.page.locator(`#activate-${WP_ROCKET_SLUG}`);
    if ((await this.deactivateLink.count()) === 0) return;
    await this.deactivateLink.click({ timeout });
    await expect
      .poll(
        async () =>
          (await this.openModal.count()) > 0 || (await activate.count()) > 0,
        { timeout, message: "the deactivation modal or the Activate link" },
      )
      .toBe(true)
      .catch(() => {
        throw new PluginDeactivationFailedError(WP_ROCKET_SLUG);
      });
    if ((await activate.count()) > 0) return;
    await this.deactivateChoice.click({ timeout });
    await this.confirm.click({ timeout });
    try {
      await expect(activate).toBeVisible({ timeout });
    } catch {
      throw new PluginDeactivationFailedError(WP_ROCKET_SLUG);
    }
  }
}
