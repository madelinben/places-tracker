/**
 * Shareable hash links for the standalone app:
 *   #/map  #/places?q=chester  #/trip?from=London&to=Chester  #/import  #/place/<place id>
 *   #/list/<pack id>   a set list with its covers, e.g. #/list/mystery
 * Unknown links open the map.
 */
export const TAB_IDS = ["map", "places", "trip", "import"] as const;
export type TabId = (typeof TAB_IDS)[number];

export interface Route {
  tab: TabId;
  /** place id to open on the map, e.g. "mystery:chester" */
  place?: string;
  /** pack id of a set list to open on the Places tab, e.g. "mystery" */
  list?: string;
  q?: string;
  from?: string;
  to?: string;
}

export function parseRoute(hash: string): Route {
  const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(query);
  const get = (k: string) => params.get(k)?.trim() || undefined;
  const [head, ...rest] = path.split("/");
  if (head === "list" && rest[0]) return { tab: "places", list: safeDecode(rest[0]) };
  if (head === "place" && rest.length) {
    const place = safeDecode(rest.join("/"));
    return place ? { tab: "map", place } : { tab: "map" };
  }
  const tab = (TAB_IDS as readonly string[]).includes(head) ? (head as TabId) : "map";
  if (tab === "places") return { tab, q: get("q") };
  if (tab === "trip") return { tab, from: get("from"), to: get("to") };
  return { tab };
}

export function routeHash(r: Route): string {
  if (r.place) return `#/place/${encodeURIComponent(r.place)}`;
  if (r.list) return `#/list/${encodeURIComponent(r.list)}`;
  const params = new URLSearchParams();
  for (const k of ["q", "from", "to"] as const) {
    const v = r[k];
    if (v) params.set(k, v);
  }
  const qs = params.toString();
  return `#/${r.tab}${qs ? `?${qs}` : ""}`;
}

/** Same page, ignoring query: used to avoid pushing history for an unchanged view. */
export const samePath = (a: string, b: string) => a.split("?")[0] === b.split("?")[0];

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return undefined;
  }
}
