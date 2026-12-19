import assert from "node:assert/strict";
import test from "node:test";
import { parseRoute, routeHash, samePath } from "./route.ts";

test("parses each tab, with its options", () => {
  assert.deepEqual(parseRoute("#/import"), { tab: "import" });
  assert.deepEqual(parseRoute("#/places?q=Chester"), { tab: "places", q: "Chester" });
  assert.deepEqual(parseRoute("#/trip?from=York&to=Bath"), { tab: "trip", from: "York", to: "Bath" });
  assert.deepEqual(parseRoute("#/place/mystery%3Achester"), { tab: "map", place: "mystery:chester" });
  assert.deepEqual(parseRoute("#/list/mystery"), { tab: "places", list: "mystery" });
});

test("unknown, empty and broken links open the map", () => {
  assert.deepEqual(parseRoute(""), { tab: "map" });
  assert.deepEqual(parseRoute("#/nope"), { tab: "map" });
  assert.deepEqual(parseRoute("#/place/%E0%A4%A"), { tab: "map" });
});

test("round-trips", () => {
  for (const h of ["#/map", "#/places?q=York%3A", "#/trip?from=London&to=Chester", "#/place/nt%3AQ2943130", "#/list/mystery"])
    assert.equal(routeHash(parseRoute(h)), h);
  assert.ok(samePath("#/places?q=a", "#/places"));
  assert.ok(!samePath("#/places", "#/trip"));
});
