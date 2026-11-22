import assert from "node:assert/strict";
import test from "node:test";
import type { Place } from "./places.ts";
import { matchStops, parseTimeline } from "./timeline.ts";

const place: Place = {
  id: "nt:1",
  pack: "nt",
  name: "Dyrham Park",
  lat: 51.4822,
  lng: -2.4,
  url: "",
};

test("parses phone export visits", () => {
  const stops = parseTimeline({
    semanticSegments: [
      {
        startTime: "2025-05-04T10:00:00Z",
        visit: { topCandidate: { placeLocation: { latLng: "51.4823°, -2.4001°" } } },
      },
      { startTime: "2025-05-04T11:00:00Z", timelinePath: [] },
    ],
  });
  assert.deepEqual(stops, [{ lat: 51.4823, lng: -2.4001, date: "2025-05-04" }]);
});

test("parses old takeout placeVisit", () => {
  const stops = parseTimeline({
    timelineObjects: [
      {
        placeVisit: {
          location: { latitudeE7: 514823000, longitudeE7: -24000000 },
          duration: { startTimestamp: "2019-01-02T00:00:00Z" },
        },
      },
    ],
  });
  assert.equal(stops?.[0].date, "2019-01-02");
});

test("rejects unknown files", () => assert.equal(parseTimeline({ hello: 1 }), null));

test("matches near stops, earliest date wins, ignores far ones", () => {
  const found = matchStops(
    [
      { lat: 51.4823, lng: -2.4001, date: "2025-06-01" },
      { lat: 51.4823, lng: -2.4001, date: "2025-05-01" },
      { lat: 51.6, lng: -2.4, date: "2025-01-01" },
    ],
    [place],
    "timeline"
  );
  assert.deepEqual([...found], [["nt:1", { date: "2025-05-01", via: "timeline" }]]);
});
