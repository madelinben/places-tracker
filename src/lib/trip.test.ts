import assert from "node:assert/strict";
import test from "node:test";
import type { Place } from "./places.ts";
import { bestStops, googleMapsUrls, orderStops, splitDays, stopsAlong, stopsAlongRoute, toGpx } from "./trip.ts";

const mk = (id: string, lat: number, lng: number): Place => ({ id, pack: "nt", name: id, lat, lng });
const A = { lat: 52, lng: -3 };
const B = { lat: 52, lng: -1 };

test("keeps corridor stops in route order, drops far ones", () => {
  const stops = stopsAlong(A, B, [mk("late", 52.01, -1.2), mk("early", 52.02, -2.8), mk("far", 53, -2)], 5);
  assert.deepEqual(stops.map((s) => s.place.id), ["early", "late"]);
});

test("bestStops caps by smallest detour", () => {
  const stops = stopsAlong(A, B, [mk("on", 52, -2), mk("off", 52.04, -2.1)], 10);
  assert.deepEqual(bestStops(stops, 1).map((s) => s.place.id), ["on"]);
});

const C = { lat: 53, lng: -1 };

test("multi-leg: place near the bend appears once, legs offset along", () => {
  const stops = stopsAlongRoute([A, B, C], [mk("bend", 52.01, -1), mk("second", 52.5, -1.02)], 5);
  assert.deepEqual(stops.map((s) => s.place.id), ["bend", "second"]);
  assert.ok(stops[1].alongKm > stops[0].alongKm);
});

test("bonus lifts a wishlist place over a cheaper detour", () => {
  const stops = stopsAlong(A, B, [mk("on", 52, -2), mk("want", 52.05, -2)], 10);
  assert.deepEqual(bestStops(stops, 1, (p) => (p.id === "want" ? 20 : 0)).map((s) => s.place.id), ["want"]);
});

test("orderStops sorts hand-picked places by position on route", () => {
  assert.deepEqual(orderStops([A, B], [mk("b", 52, -1.5), mk("a", 52, -2.5)]).map((p) => p.id), ["a", "b"]);
});

test("splitDays breaks when a day passes the limit", () => {
  const days = splitDays(A, [mk("s1", 52, -2.5), mk("s2", 52, -2), mk("s3", 52, -1.5)], 60);
  assert.ok(days.length > 1);
  assert.equal(days.flat().length, 3);
});

test("googleMapsUrls chunks long routes; gpx escapes names", () => {
  const pts = Array.from({ length: 12 }, (_, i) => ({ lat: 52 + i / 10, lng: -2 }));
  assert.equal(googleMapsUrls(pts).length, 2);
  assert.ok(toGpx("a&b", [{ ...A, label: "<x>" }]).includes("a&#38;b"));
});
