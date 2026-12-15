import { test, expect } from "@playwright/test";

import { expectedStorage } from "./settings-readback";

test.describe("expectedStorage", () => {
  test("expects Combine JavaScript stored off when Delay JavaScript is on too", () => {
    expect(
      expectedStorage(["lazyload", "delay_js", "minify_concatenate_js"]),
    ).toEqual({
      on: ["lazyload", "delay_js"],
      forcedOff: ["minify_concatenate_js"],
    });
  });

  test("expects everything stored on when nothing conflicts", () => {
    expect(expectedStorage(["lazyload", "minify_concatenate_js"])).toEqual({
      on: ["lazyload", "minify_concatenate_js"],
      forcedOff: [],
    });
    expect(expectedStorage([])).toEqual({ on: [], forcedOff: [] });
  });
});
