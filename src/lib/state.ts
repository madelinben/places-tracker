import type { PackId, Place } from "./places.ts";

export type VisitSource = "manual" | "timeline" | "photo" | "checkin";

export interface Visit {
  /** YYYY-MM-DD, empty when unknown */
  date: string;
  via: VisitSource;
}

/** What the last confirmed import did, so the app can say how up to date it is. */
export interface ImportRecord {
  /** YYYY-MM-DD the import was added */
  at: string;
  via: VisitSource;
  stops: number;
  added: number;
  /** newest stop date in the file (YYYY-MM-DD), empty when unknown */
  upTo: string;
}

/** Reported by an importer alongside the places it matched. */
export type ImportSummary = Pick<ImportRecord, "via" | "stops" | "upTo">;

export interface PlacesData {
  visited: Record<string, Visit>;
  lastImport?: ImportRecord;
  home?: { lat: number; lng: number };
  theme: string;
  detail: string;
}

export const EMPTY: PlacesData = { visited: {}, theme: "cartoon", detail: "medium" };

export function parsePlacesData(raw: unknown): PlacesData | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Partial<PlacesData>;
  if (typeof r.visited !== "object" || r.visited === null) return null;
  const li = r.lastImport;
  return {
    visited: r.visited,
    lastImport:
      li && typeof li === "object" && typeof li.at === "string" && typeof li.via === "string"
        ? li
        : undefined,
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

/** Newest stop date, "" when none have dates. */
export const newestDate = (stops: { date: string }[]) =>
  stops.reduce((max, s) => (s.date > max ? s.date : max), "");

/** Whole days from a YYYY-MM-DD date to today. */
export function daysSince(date: string, now = new Date()): number {
  const then = Date.parse(`${date}T00:00:00Z`);
  const today = Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(then) ? 0 : Math.max(0, Math.round((today - then) / 86_400_000));
}

/** Nudge to export and import again this many days after the last import. */
export const UPDATE_AFTER_DAYS = 30;
