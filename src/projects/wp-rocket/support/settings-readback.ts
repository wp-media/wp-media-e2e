/**
 * What WP Rocket stores of the settings a user turned on, which is not always all of them: it
 * reconciles some on save (read from `Engine/Optimization/DelayJS/Admin/Settings.php` at 3.24.4:
 * Delay JavaScript execution forces Combine JavaScript off, as combining defeats the delay).
 */

/** The settings WP Rocket turns off on save when the key's setting is on: `[on, forcedOff]`. */
const FORCED_OFF: readonly (readonly [string, string])[] = [
  ["delay_js", "minify_concatenate_js"],
];

/** What the option should hold after saving with `turnedOn` switched on. */
export interface ExpectedStorage {
  /** Settings stored on. */
  readonly on: readonly string[];
  /** Settings turned on in the screen that WP Rocket stores off by design. */
  readonly forcedOff: readonly string[];
}

/**
 * Splits the settings a user turned on into what is stored on and what WP Rocket turns back off.
 *
 * @param turnedOn - the names turned on in the screen.
 */
export function expectedStorage(turnedOn: readonly string[]): ExpectedStorage {
  const forcedOff = FORCED_OFF.filter(
    ([cause, effect]) => turnedOn.includes(cause) && turnedOn.includes(effect),
  ).map(([, effect]) => effect);
  return {
    on: turnedOn.filter((name) => !forcedOff.includes(name)),
    forcedOff,
  };
}
