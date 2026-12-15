import type { PackId, Place } from "./places.ts";

export type VisitSource = "manual" | "timeline" | "photo" | "checkin" | "shared";

export interface Visit {
  /** YYYY-MM-DD, empty when unknown */
  date: string;
  via: VisitSource;
}

export interface PlacesData {
  visited: Record<string, Visit>;
  home?: { lat: number; lng: number };
  theme: string;
  detail: string;
}

export const EMPTY: PlacesData = { visited: {}, theme: "cartoon", detail: "medium" };

export function parsePlacesData(raw: unknown): PlacesData | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Partial<PlacesData>;
  if (typeof r.visited !== "object" || r.visited === null) return null;
  return {
    visited: r.visited,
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

export function progress(
  pack: PackId,
  places: Place[],
  visited: PlacesData["visited"]
): PackProgress {
  return { pack, total: places.length, done: places.filter((p) => visited[p.id]).length };
}

/** Merge new visits without overwriting existing (manual dates win). */
export function mergeVisits(
  visited: PlacesData["visited"],
  found: Map<string, Visit>
): PlacesData["visited"] {
  const next = { ...visited };
  for (const [id, v] of found) next[id] ??= v;
  return next;
}
