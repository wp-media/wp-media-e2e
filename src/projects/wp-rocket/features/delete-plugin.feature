@wp-rocket @smoke @plugin
Feature: Deleting WP Rocket from the plugins screen

  Deleting a plugin through wp-admin is not the same as removing its files: WordPress runs the plugin's
  uninstall first, which is where WP Rocket clears its options, tables, capabilities and scheduled
  events. Each scenario asserts both halves, the plugin gone and what it wrote with it, from the site
  rather than from the screen that did the deleting.

  WP Rocket asks before it is deactivated (a "Facing an issue?" modal), so deactivation is part of
  every scenario's flow, not a precondition WP-CLI could stand in for. A fatal PHP logs on the way is
  caught by the `@plugin` hooks' `debug.log` check after each scenario.

  With every setting on, the database optimization the save starts may still have a batch queued when
  the plugin goes: WP Rocket's uninstall does not clear that row, so the second scenario leaves it out
  of what it holds against the uninstall.

  Scenario: Deleting a deactivated WP Rocket removes it and what its uninstall owns
    Given WP Rocket is deactivated
    When I delete WP Rocket from the plugins screen
    Then WP Rocket is no longer installed on the site
    And nothing WP Rocket's uninstall deletes is left on the site
    And the site holds nothing of WP Rocket in its database

  @requires-clean-imagify
  Scenario: Deleting an active WP Rocket with every setting on deactivates it first and still removes it and what its uninstall owns
    Given every WP Rocket setting is turned on
    When I delete WP Rocket from the plugins screen
    Then WP Rocket is no longer installed on the site
    And nothing WP Rocket's uninstall deletes is left on the site
    And the site holds nothing of WP Rocket in its database but the work its settings had queued
