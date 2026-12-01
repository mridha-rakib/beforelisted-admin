import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("renter management combines marketing controls and registration search", () => {
  const source = readFileSync("app/(admin)/renters/page.tsx", "utf8");
  for (const text of ["Marketing Emails", "Register Date", "marketing_unsubscribed_source", "search.trim()", "registrationDate"]) assert.ok(source.includes(text));
});

test("category upload keeps its API route", () => {
  const categories = readFileSync("app/(admin)/moving-discounts/page.tsx", "utf8");
  assert.ok(categories.includes("/icon"));
});

test("All Market Agent Notes history is not part of this release", () => {
  // Removed at the client's request; preserved on archive/phase-10-section-10-agent-notes.
  assert.equal(existsSync("components/AllMarketShareHistory.tsx"), false);
  const request = readFileSync("app/(admin)/renters/[id]/requests/[requestId]/page.tsx", "utf8");
  assert.ok(!request.includes("all-market-shares"));
  assert.ok(!request.includes("AllMarketShareHistory"));
});
