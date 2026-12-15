import assert from "node:assert/strict";
import { test } from "node:test";
import type { Place } from "./places.ts";
import { mergeShared, parseSharedVisits, sharedOnly } from "./sharedVisits.ts";
import { describeVisit, sameTrip } from "./trips.ts";

const place = (id: string, name: string): Place => ({ id, pack: "nt", name, lat: 53, lng: -2 });
const places = [place("nt:1", "Beeston"), place("nt:2", "Cholmondeley"), place("eh:3", "Chester Castle"), place("nt:4", "Dunham")];

test("same-trip lists the other places visited the same day, sorted by name", () => {
  const visited = {
    "nt:1": { date: "2026-05-01", via: "manual" as const },
    "nt:2": { date: "2026-05-01", via: "manual" as const },
    "eh:3": { date: "2026-05-01", via: "timeline" as const },
    "nt:4": { date: "2026-06-01", via: "manual" as const },
  };
  assert.deepEqual(sameTrip(visited, "nt:1", places).map((p) => p.name), ["Chester Castle", "Cholmondeley"]);
  assert.deepEqual(sameTrip(visited, "nt:4", places), []);
});

test("a visit without a date has no trip and an unvisited place has none either", () => {
  const visited = { "nt:1": { date: "", via: "manual" as const }, "nt:2": { date: "", via: "manual" as const } };
  assert.deepEqual(sameTrip(visited, "nt:1", places), []);
  assert.deepEqual(sameTrip(visited, "nt:3", places), []);
});

test("merge: the file adds visits, the app wins on conflicts, and file-only visits are identified", () => {
  const shared = { "nt:1": { date: "2025-01-01", via: "manual" as const }, "nt:2": { date: "2025-02-02", via: "manual" as const } };
  const local = { "nt:2": { date: "2026-03-03", via: "manual" as const } };
  const merged = mergeShared(local, shared);
  assert.equal(merged["nt:1"]?.via, "shared");
  assert.equal(merged["nt:2"]?.date, "2026-03-03");
  assert.deepEqual([...sharedOnly(local, shared)], ["nt:1"]);
});

test("parsing the shared file ignores bad rows and bad dates", () => {
  const raw = { visited: { "nt:ok": { date: "2026-01-02" }, "bad id": { date: "2026-01-02" }, "nt:2": { date: "yesterday" }, "eh:3": {} } };
  assert.deepEqual(Object.keys(parseSharedVisits(raw)).sort(), ["eh:3", "nt:ok"]);
  assert.deepEqual(parseSharedVisits(null), {});
  assert.deepEqual(parseSharedVisits({ visited: 5 }), {});
});

test("describing a visit says where it came from", () => {
  assert.equal(describeVisit({ date: "2026-05-01", via: "shared" }), "Visited 2026-05-01 (from visits.json)");
  assert.equal(describeVisit(undefined), "");
});
