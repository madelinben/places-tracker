import type { LatLng } from "./geo.ts";

export const PACKS = [
  { id: "nt", label: "National Trust", colour: "#2e7d32" },
  { id: "eh", label: "English Heritage", colour: "#b71c1c" },
  { id: "rhs", label: "RHS Gardens", colour: "#ad1457" },
  { id: "museum", label: "Museums", colour: "#1565c0" },
  { id: "cadw", label: "Cadw", colour: "#c62828" },
  { id: "hes", label: "Historic Environment Scotland", colour: "#283593" },
  { id: "nts", label: "National Trust for Scotland", colour: "#00695c" },
  { id: "rspb", label: "RSPB reserves", colour: "#00838f" },
  { id: "wt", label: "Wildlife Trusts", colour: "#558b2f" },
  { id: "woodland", label: "Woodland Trust", colour: "#4e342e" },
  { id: "town", label: "Towns & cities", colour: "#ef6c00" },
] as const;

export type PackId = (typeof PACKS)[number]["id"];

export interface Place extends LatLng {
  /** unique across packs: "nt:w123" */
  id: string;
  pack: PackId;
  name: string;
  url?: string;
}

// data/*.json rows: [osmId, name, lat, lng, website?]
type Row = [string, string, number, number, string?];

const loaders: Record<PackId, () => Promise<{ default: (string | number)[][] }>> = {
  nt: () => import("../data/nt.json"),
  eh: () => import("../data/eh.json"),
  rhs: () => import("../data/rhs.json"),
  museum: () => import("../data/museum.json"),
  cadw: () => import("../data/cadw.json"),
  hes: () => import("../data/hes.json"),
  nts: () => import("../data/nts.json"),
  rspb: () => import("../data/rspb.json"),
  wt: () => import("../data/wt.json"),
  woodland: () => import("../data/woodland.json"),
  town: () => import("../data/town.json"),
};

export async function loadPack(pack: PackId): Promise<Place[]> {
  const { default: rows } = await loaders[pack]();
  return (rows as Row[]).map(([id, name, lat, lng, url]) => ({ id: `${pack}:${id}`, pack, name, lat, lng, url }));
}
