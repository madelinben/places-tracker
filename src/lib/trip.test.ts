import assert from "node:assert/strict";
import test from "node:test";
import type { Place } from "./places.ts";
import { bestStops, stopsAlong } from "./trip.ts";

const mk = (id: string, lat: number, lng: number): Place => ({
  id,
  pack: "nt",
  name: id,
  lat,
  lng,
});
const A = { lat: 52, lng: -3 };
const B = { lat: 52, lng: -1 };

test("keeps corridor stops in route order, drops far ones", () => {
  const stops = stopsAlong(
    A,
    B,
    [mk("late", 52.01, -1.2), mk("early", 52.02, -2.8), mk("far", 53, -2)],
    5
  );
  assert.deepEqual(
    stops.map((s) => s.place.id),
    ["early", "late"]
  );
});

test("bestStops caps by smallest detour", () => {
  const stops = stopsAlong(A, B, [mk("on", 52, -2), mk("off", 52.04, -2.1)], 10);
  assert.deepEqual(
    bestStops(stops, 1).map((s) => s.place.id),
    ["on"]
  );
});
