import { gridKey, haversineKm, type LatLng } from "./geo.ts";
import type { Place } from "./places.ts";
import type { Visit } from "./state.ts";

export interface Stop extends LatLng {
  /** YYYY-MM-DD or "" */
  date: string;
}

const date = (iso: unknown) => (typeof iso === "string" ? iso.slice(0, 10) : "");

/** "51.5074°, -0.1278°" -> LatLng (new on-device export) */
function parseLatLng(s: unknown): LatLng | null {
  if (typeof s !== "string") return null;
  const m = s.match(/(-?\d+(?:\.\d+)?)°?\s*,\s*(-?\d+(?:\.\d+)?)/);
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
}

interface NewSegment {
  startTime?: string;
  visit?: { topCandidate?: { placeLocation?: { latLng?: string } } };
}
interface OldObject {
  placeVisit?: {
    location?: { latitudeE7?: number; longitudeE7?: number };
    duration?: { startTimestamp?: string };
  };
}

/**
 * Reads the stops (not the raw travel points) from Google Timeline exports:
 * - phone export (2024+): { semanticSegments: [{ visit }] }
 * - old Takeout: { timelineObjects: [{ placeVisit }] }
 * Returns null when the file is neither, so the UI can say so.
 */
export function parseTimeline(json: unknown): Stop[] | null {
  if (typeof json !== "object" || json === null) return null;
  const j = json as { semanticSegments?: NewSegment[]; timelineObjects?: OldObject[] };
  if (Array.isArray(j.semanticSegments)) {
    return j.semanticSegments.flatMap((s) => {
      const at = parseLatLng(s.visit?.topCandidate?.placeLocation?.latLng);
      return at ? [{ ...at, date: date(s.startTime) }] : [];
    });
  }
  if (Array.isArray(j.timelineObjects)) {
    return j.timelineObjects.flatMap(({ placeVisit: v }) => {
      const { latitudeE7: la, longitudeE7: ln } = v?.location ?? {};
      return la != null && ln != null
        ? [{ lat: la / 1e7, lng: ln / 1e7, date: date(v?.duration?.startTimestamp) }]
        : [];
    });
  }
  return null;
}

/** Nearest place within radiusKm of any stop. Earliest date wins. */
export function matchStops(
  stops: Stop[],
  places: Place[],
  via: Visit["via"],
  radiusKm = 0.4
): Map<string, Visit> {
  const grid = new Map<string, Place[]>();
  for (const p of places) {
    const k = gridKey(p);
    grid.set(k, [...(grid.get(k) ?? []), p]);
  }
  const found = new Map<string, Visit>();
  for (const s of stops) {
    const cell = gridKey(s);
    const [la, ln] = cell.split(":").map(Number);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const p of grid.get(`${la + dy}:${ln + dx}`) ?? []) {
          if (haversineKm(s, p) > radiusKm) continue;
          const prev = found.get(p.id);
          if (!prev || (s.date && (!prev.date || s.date < prev.date))) {
            found.set(p.id, { date: s.date, via });
          }
        }
      }
    }
  }
  return found;
}
