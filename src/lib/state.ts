import type { PackId, Place } from "./places.ts";

export type VisitSource = "manual" | "timeline" | "photo" | "checkin";

export interface Visit {
  /** YYYY-MM-DD, empty when unknown */
  date: string;
  via: VisitSource;
  note?: string;
  /** 1-5 */
  rating?: number;
}

export interface Waypoint {
  label: string;
  lat: number;
  lng: number;
}

export interface Trip {
  id: string;
  name: string;
  /** ordered, at least 2 */
  waypoints: Waypoint[];
  /** chosen place ids, in route order */
  stops: string[];
  corridorKm: number;
  created: string;
  done?: boolean;
}

export interface PlacesData {
  version: 1;
  visited: Record<string, Visit>;
  /** places on the wishlist: ranked higher by the trip planner */
  want: Record<string, true>;
  /** packs the user is a member of (free entry): ranked higher by the trip planner */
  memberships: PackId[];
  trips: Trip[];
  home?: { lat: number; lng: number };
  theme: string;
  detail: string;
}

export const EMPTY: PlacesData = { version: 1, visited: {}, want: {}, memberships: [], trips: [], theme: "cartoon", detail: "medium" };

export function parsePlacesData(raw: unknown): PlacesData | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Partial<PlacesData>;
  if (typeof r.visited !== "object" || r.visited === null) return null;
  // Older backups lack want/memberships/trips: default them. Never drop unknown visits.
  return {
    version: 1,
    visited: r.visited,
    want: typeof r.want === "object" && r.want !== null ? r.want : {},
    memberships: Array.isArray(r.memberships) ? r.memberships : [],
    trips: Array.isArray(r.trips) ? r.trips : [],
    home: r.home,
    theme: typeof r.theme === "string" ? r.theme : EMPTY.theme,
    detail: typeof r.detail === "string" ? r.detail : EMPTY.detail,
  };
}

export interface PackProgress {
  pack: PackId;
  done: number;
  total: number;
}

export function progress(pack: PackId, places: Place[], visited: PlacesData["visited"]): PackProgress {
  return { pack, total: places.length, done: places.filter((p) => visited[p.id]).length };
}

/** Merge new visits without overwriting existing (manual dates win). */
export function mergeVisits(visited: PlacesData["visited"], found: Map<string, Visit>): PlacesData["visited"] {
  const next = { ...visited };
  for (const [id, v] of found) next[id] ??= v;
  return next;
}
