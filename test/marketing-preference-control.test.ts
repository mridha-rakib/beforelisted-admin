import assert from "node:assert/strict";
import { test } from "node:test";
import { marketingPreferenceControl } from "../lib/marketingPreference";

test("legacy defaults and origin locks govern Admin checkbox behavior", () => {
  assert.deepEqual(marketingPreferenceControl(undefined), { active: true, locked: false });
  assert.deepEqual(marketingPreferenceControl("Unsubscribed", "Renter"), { active: false, locked: true });
  assert.deepEqual(marketingPreferenceControl("Unsubscribed", "Admin"), { active: false, locked: false });
  assert.deepEqual(marketingPreferenceControl("Unsubscribed"), { active: false, locked: true });
});
