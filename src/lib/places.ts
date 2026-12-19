import type { LatLng } from "./geo.ts";

/**
 * kind "place": somewhere you visit; imports and "I'm here" can tick it.
 * kind "list": a set list you complete (e.g. a guidebook series). Each pin is where the item
 * starts, so being near it proves nothing: only ticked by hand.
 */
export type PackKind = "place" | "list";

export const PACKS = [
  { id: "nt", label: "National Trust", colour: "#2e7d32", kind: "place" },
  { id: "eh", label: "English Heritage", colour: "#b71c1c", kind: "place" },
  { id: "rhs", label: "RHS Gardens", colour: "#ad1457", kind: "place" },
  { id: "museum", label: "Museums", colour: "#1565c0", kind: "place" },
  { id: "town", label: "Towns & cities", colour: "#ef6c00", kind: "place" },
  { id: "mystery", label: "Mystery Guides", colour: "#00838f", kind: "list" },
] as const satisfies readonly { id: string; label: string; colour: string; kind: PackKind }[];

export type PackId = (typeof PACKS)[number]["id"];

export const packOf = (id: PackId) => PACKS.find((p) => p.id === id);
export const isList = (place: Pick<Place, "pack">) => packOf(place.pack)?.kind === "list";
/** Places that imports and check-in may tick automatically. */
export const autoMatchable = (places: Place[]) => places.filter((p) => !isList(p));

export interface Place extends LatLng {
  /** unique across packs: "nt:w123" */
  id: string;
  pack: PackId;
  name: string;
  url?: string;
  /** extra line, e.g. a list item's start point */
  detail?: string;
}

// data/*.json rows: [osmId, name, lat, lng, website?, detail?]
type Row = [string, string, number, number, string?, string?];

const loaders: Record<PackId, () => Promise<{ default: (string | number)[][] }>> = {
  nt: () => import("../data/nt.json"),
  eh: () => import("../data/eh.json"),
  rhs: () => import("../data/rhs.json"),
  museum: () => import("../data/museum.json"),
  town: () => import("../data/town.json"),
  mystery: () => import("../data/mystery.json"),
};

export async function loadPack(pack: PackId): Promise<Place[]> {
  const { default: rows } = await loaders[pack]();
  return (rows as Row[]).map(([id, name, lat, lng, url, detail]) => ({
    id: `${pack}:${id}`,
    pack,
    name,
    lat,
    lng,
    url: url || undefined,
    detail,
  }));
}
