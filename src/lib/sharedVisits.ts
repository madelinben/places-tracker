import type { PlacesData, Visit } from "./state.ts";

/**
 * Visits kept in a committed `visits.json` (a backup exported from the app) so every device shows them.
 * They are read-only in the app: change the file to change them. Anything marked in the app wins over the file.
 */
export function mergeShared(local: PlacesData["visited"], shared: PlacesData["visited"]): PlacesData["visited"] {
  const out: PlacesData["visited"] = {};
  for (const [id, v] of Object.entries(shared)) out[id] = { ...v, via: "shared" };
  return { ...out, ...local };
}

/** Only the file's visits that are not overridden locally (those cannot be undone in the app). */
export function sharedOnly(local: PlacesData["visited"], shared: PlacesData["visited"]): Set<string> {
  return new Set(Object.keys(shared).filter((id) => !(id in local)));
}

/** Reads `{ "visited": { "<place id>": { "date": "YYYY-MM-DD", ... } } }`; ignores anything malformed. */
export function parseSharedVisits(raw: unknown): PlacesData["visited"] {
  if (typeof raw !== "object" || raw === null) return {};
  const visited = (raw as { visited?: unknown }).visited;
  if (typeof visited !== "object" || visited === null) return {};
  const out: Record<string, Visit> = {};
  for (const [id, v] of Object.entries(visited)) {
    const date = typeof (v as { date?: unknown })?.date === "string" ? (v as { date: string }).date : "";
    if (/^[a-z]+:[A-Za-z0-9_-]+$/.test(id) && (date === "" || /^\d{4}-\d{2}-\d{2}$/.test(date))) out[id] = { date, via: "shared" };
  }
  return out;
}

export async function fetchSharedVisits(url: string): Promise<PlacesData["visited"]> {
  try {
    const res = await fetch(url, { cache: "no-cache" });
    return res.ok ? parseSharedVisits(await res.json()) : {};
  } catch {
    return {};
  }
}
