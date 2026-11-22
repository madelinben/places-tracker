import assert from "node:assert/strict";
import test from "node:test";
import { boundsAround, haversineKm, inBounds, toSegment } from "./geo.ts";

test("London to Chester is roughly 265km as the crow flies", () => {
  const km = haversineKm({ lat: 51.5074, lng: -0.1278 }, { lat: 53.1906, lng: -2.8908 });
  assert.ok(km > 255 && km < 275, String(km));
});

test("bounds contain padded points only", () => {
  const b = boundsAround([{ lat: 52, lng: -1 }], 10);
  assert.ok(inBounds({ lat: 52.05, lng: -1 }, b));
  assert.ok(!inBounds({ lat: 52.5, lng: -1 }, b));
});

test("segment distance and progress", () => {
  const { km, t } = toSegment(
    { lat: 52.01, lng: -1.5 },
    { lat: 52, lng: -2 },
    { lat: 52, lng: -1 }
  );
  assert.ok(km > 1 && km < 1.2, String(km));
  assert.ok(Math.abs(t - 0.5) < 0.01);
});
