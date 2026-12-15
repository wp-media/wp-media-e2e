@wp-rocket @smoke @plugin @requires-clean-imagify
Feature: Turning on every WP Rocket setting

  Every setting the licensed screen offers is turned on and saved, the CDN with a CNAME and the
  advanced-rules fields filled, and the database optimization started: the combination no one
  configures but that has to leave the site working. The licence is the suite's dummy one, so what
  needs an account (Remove Unused CSS, RocketCDN) is disabled on the screen and left alone.

  A fatal PHP logs while the settings are saved or the site is visited is caught by the `@plugin`
  hooks' `debug.log` check after the scenario.

  Scenario: Every setting saved leaves a site that still loads
    When I turn on every WP Rocket setting
    Then WP Rocket's settings hold every setting that was turned on
    And an anonymous visitor's home page is served with WP Rocket's footprint
