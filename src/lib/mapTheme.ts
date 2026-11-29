import type { Map as MaplibreMap } from "maplibre-gl";

export interface Palette {
  label: string;
  background: string;
  land: string;
  green: string;
  water: string;
  building: string;
  road: string;
  roadCasing: string;
  text: string;
  halo: string;
}

/** Recolours the OpenFreeMap "liberty" vector style. No custom style hosting needed. */
export const THEMES: Record<string, Palette> = {
  cartoon: {
    label: "Cartoon",
    background: "#fdf3d8",
    land: "#fbe9b7",
    green: "#9be56f",
    water: "#4cc9f0",
    building: "#ffb36b",
    road: "#ffffff",
    roadCasing: "#ff7aa8",
    text: "#3a2a6b",
    halo: "#ffffff",
  },
  pokemon: {
    label: "Go-style",
    background: "#dff3e4",
    land: "#e7f6e9",
    green: "#a8e6a1",
    water: "#7fd6ee",
    building: "#cfe6f5",
    road: "#ffffff",
    roadCasing: "#a7d3ee",
    text: "#2d6a8f",
    halo: "#f2fbff",
  },
  gta: {
    label: "Los Santos",
    background: "#c9c2a8",
    land: "#d6cfb4",
    green: "#a3b18a",
    water: "#6f98b8",
    building: "#b8ae92",
    road: "#f2c14e",
    roadCasing: "#7a6a3a",
    text: "#2b2b2b",
    halo: "#e8e2cc",
  },
  classic: {
    label: "Classic",
    background: "#f3f1ec",
    land: "#f3f1ec",
    green: "#cfe5c3",
    water: "#a8d3f0",
    building: "#e3ddd3",
    road: "#ffffff",
    roadCasing: "#cfc9bd",
    text: "#334155",
    halo: "#ffffff",
  },
};

export const DETAILS = { low: "Simple", medium: "Balanced", high: "Detailed" } as const;
export type Detail = keyof typeof DETAILS;

const has = (id: string, re: RegExp) => re.test(id);

/** Layer ids hidden per detail level (the rest of liberty stays). */
function hidden(id: string, type: string, detail: Detail): boolean {
  if (id === "natural_earth" || id === "building-3d" || id === "road_area_pattern") return true;
  if (detail === "high") return false;
  if (has(id, /one_way|shield|hatching|aeroway|poi_r1$|poi_r7$|transit/)) return true;
  if (detail === "medium") return has(id, /path_pedestrian|service_track/);
  if (type === "symbol") return !has(id, /label_(city|town|country|state)|water_name/);
  return has(id, /minor|service|link|path|street|rail|building|boundary_3|park_outline|poi/);
}

type PaintKey = Parameters<MaplibreMap["setPaintProperty"]>[1];

function colourFor(id: string, type: string, p: Palette): [PaintKey, string] | null {
  if (type === "background") return ["background-color", p.background];
  if (type === "symbol") return ["text-color", p.text];
  if (type === "fill") {
    if (id === "building") return ["fill-color", p.building];
    if (has(id, /water/)) return ["fill-color", p.water];
    if (has(id, /park|wood|grass|wetland|pitch/)) return ["fill-color", p.green];
    if (has(id, /aeroway|road/)) return ["fill-color", p.road];
    return ["fill-color", p.land];
  }
  if (type === "line") {
    if (has(id, /water/)) return ["line-color", p.water];
    if (has(id, /park_outline/)) return ["line-color", p.green];
    if (has(id, /casing/)) return ["line-color", p.roadCasing];
    if (has(id, /rail/)) return ["line-color", p.roadCasing];
    if (has(id, /boundary/)) return ["line-color", p.roadCasing];
    return ["line-color", p.road];
  }
  return null;
}

export function applyMapTheme(map: MaplibreMap, themeId: string, detail: Detail): void {
  const p = THEMES[themeId] ?? THEMES.cartoon;
  for (const { id, type } of map.getStyle().layers) {
    if (id.startsWith("pt-")) continue;
    map.setLayoutProperty(id, "visibility", hidden(id, type, detail) ? "none" : "visible");
    const paint = colourFor(id, type, p);
    if (paint) map.setPaintProperty(id, paint[0], paint[1]);
    if (type === "symbol") {
      map.setPaintProperty(id, "text-halo-color", p.halo);
      map.setPaintProperty(id, "text-halo-width", 1.5);
    }
  }
}
