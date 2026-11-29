import assert from "node:assert/strict";
import test from "node:test";
import { parsePlacesData } from "./state.ts";

test("old backup (no trips/want/memberships) parses with defaults, visits kept", () => {
  const d = parsePlacesData({ visited: { "nt:1": { date: "2025-01-01", via: "manual" } }, theme: "go", detail: "high" });
  assert.deepEqual(d?.trips, []);
  assert.deepEqual(d?.memberships, []);
  assert.equal(Object.keys(d?.visited ?? {}).length, 1);
  assert.equal(parsePlacesData("nope"), null);
});
