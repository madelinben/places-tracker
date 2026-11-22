import { boundsAround, haversineKm, inBounds, type LatLng, toSegment } from "./geo.ts";
import type { Place } from "./places.ts";

export interface Stop {
  place: Place;
  /** km off the straight line */
  offKm: number;
  /** km from start, measured along the line */
  alongKm: number;
  /** extra km if you detour via this stop */
  detourKm: number;
}

/**
 * Unvisited places near the straight line start->end, in driving order.
 * Box prefilter, then point-to-segment distance. No road graph: straight-line
 * corridor, so treat distances as a guide.
 */
export function stopsAlong(
  start: LatLng,
  end: LatLng,
  places: Place[],
  corridorKm: number
): Stop[] {
  const box = boundsAround([start, end], corridorKm);
  const total = haversineKm(start, end);
  const out: Stop[] = [];
  for (const place of places) {
    if (!inBounds(place, box)) continue;
    const { km, t } = toSegment(place, start, end);
    if (km > corridorKm) continue;
    out.push({
      place,
      offKm: km,
      alongKm: t * total,
      detourKm: haversineKm(start, place) + haversineKm(place, end) - total,
    });
  }
  return out.sort((a, b) => a.alongKm - b.alongKm);
}

/** Cheapest-detour stops, capped, back in route order. */
export function bestStops(stops: Stop[], max: number): Stop[] {
  return [...stops]
    .sort((a, b) => a.detourKm - b.detourKm)
    .slice(0, max)
    .sort((a, b) => a.alongKm - b.alongKm);
}
