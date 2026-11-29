import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("renter management combines marketing controls and registration search", () => {
  const source = readFileSync("app/(admin)/renters/page.tsx", "utf8");
  for (const text of ["Marketing Emails", "Register Date", "marketing_unsubscribed_source", "search.trim()", "registrationDate"]) assert.ok(source.includes(text));
});

test("category upload and share history retain API routes", () => {
  const categories = readFileSync("app/(admin)/moving-discounts/page.tsx", "utf8");
  const history = readFileSync("components/AllMarketShareHistory.tsx", "utf8");
  assert.ok(categories.includes("/icon"));
  assert.ok(history.includes("/all-market-shares"));
  assert.ok(history.includes("not proof of delivery"));
});
