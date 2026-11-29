import { type LatLng, boundsAround, haversineKm, inBounds, toSegment } from "./geo.ts";
import type { Place } from "./places.ts";

// ponytail: straight-line geometry only. To use real roads, replace alongRoute/pathKm with an OSRM
// (router.project-osrm.org) route call and keep everything else.

export interface Stop {
  place: Place;
  /** km off the route line */
  offKm: number;
  /** km from start, measured along the route */
  alongKm: number;
  /** extra km if you detour via this stop (first leg it matched) */
  detourKm: number;
}

/** Closest point of the polyline to `p`: km off it and km along it from the first point. */
export function alongRoute(p: LatLng, route: LatLng[]): { offKm: number; alongKm: number; detourKm: number } {
  let best = { offKm: Infinity, alongKm: 0, detourKm: 0 };
  let before = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i];
    const b = route[i + 1];
    const len = haversineKm(a, b);
    const { km, t } = toSegment(p, a, b);
    if (km < best.offKm) {
      best = { offKm: km, alongKm: before + t * len, detourKm: haversineKm(a, p) + haversineKm(p, b) - len };
    }
    before += len;
  }
  return best;
}

/** Unvisited-or-any places within corridorKm of the route polyline, in route order. */
export function stopsAlongRoute(route: LatLng[], places: Place[], corridorKm: number): Stop[] {
  if (route.length < 2) return [];
  const box = boundsAround(route, corridorKm);
  const out: Stop[] = [];
  for (const place of places) {
    if (!inBounds(place, box)) continue;
    const r = alongRoute(place, route);
    if (r.offKm <= corridorKm) out.push({ place, ...r });
  }
  return out.sort((a, b) => a.alongKm - b.alongKm);
}

/** Single leg A->B. Kept for callers that only have two points. */
export const stopsAlong = (start: LatLng, end: LatLng, places: Place[], corridorKm: number) =>
  stopsAlongRoute([start, end], places, corridorKm);

/** Km credit taken off a stop's detour so wishlist and member-pack places rank higher. */
export const WANT_BONUS_KM = 8;
export const MEMBER_BONUS_KM = 5;

/** Cheapest-detour stops, capped, back in route order. `bonus` returns km credit for a place. */
export function bestStops(stops: Stop[], max: number, bonus: (p: Place) => number = () => 0): Stop[] {
  return [...stops]
    .sort((a, b) => a.detourKm - bonus(a.place) - (b.detourKm - bonus(b.place)))
    .slice(0, max)
    .sort((a, b) => a.alongKm - b.alongKm);
}

/** Put any set of places (auto or hand-picked) in route order. */
export function orderStops(route: LatLng[], places: Place[]): Place[] {
  return places
    .map((p) => ({ p, along: alongRoute(p, route).alongKm }))
    .sort((a, b) => a.along - b.along)
    .map((x) => x.p);
}

/** Straight-line km start -> each stop, times a road factor. Labelled an estimate in the UI. */
export const ROAD_FACTOR = 1.3;

/** Split ordered stops into days so each day stays under maxKmPerDay (estimated road km). */
export function splitDays(start: LatLng, stops: Place[], maxKmPerDay: number): Place[][] {
  const days: Place[][] = [[]];
  let used = 0;
  let prev = start;
  for (const s of stops) {
    const leg = haversineKm(prev, s) * ROAD_FACTOR;
    const day = days[days.length - 1];
    if (day.length && used + leg > maxKmPerDay) {
      days.push([s]);
      used = haversineKm(prev, s) * ROAD_FACTOR; // new day starts where the last stop was
    } else {
      day.push(s);
      used += leg;
    }
    prev = s;
  }
  return days;
}

export function routeKm(points: LatLng[]): number {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += haversineKm(points[i - 1], points[i]);
  return km * ROAD_FACTOR;
}

/** Google Maps directions links; one link holds origin + destination + 8 waypoints, so chunk long trips. */
export function googleMapsUrls(points: LatLng[]): string[] {
  const urls: string[] = [];
  const ll = (p: LatLng) => `${p.lat},${p.lng}`;
  for (let i = 0; i < points.length - 1; i += 9) {
    const chunk = points.slice(i, i + 10);
    if (chunk.length < 2) break;
    const mid = chunk.slice(1, -1).map(ll).join("|");
    urls.push(
      `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${ll(chunk[0])}&destination=${ll(chunk[chunk.length - 1])}${mid ? `&waypoints=${mid}` : ""}`
    );
  }
  return urls;
}

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** GPX 1.1 route: import into OsmAnd, Garmin, Komoot... */
export function toGpx(name: string, points: (LatLng & { label: string })[]): string {
  const pts = points.map((p) => `<rtept lat="${p.lat}" lon="${p.lng}"><name>${esc(p.label)}</name></rtept>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="places-tracker" xmlns="http://www.topografix.com/GPX/1/1"><rte><name>${esc(name)}</name>${pts}</rte></gpx>`;
}

export function itinerary(name: string, days: { label: string; stops: string[] }[]): string {
  return [name, ...days.flatMap((d) => [`\n${d.label}`, ...d.stops.map((s, i) => `${i + 1}. ${s}`)])].join("\n");
}
