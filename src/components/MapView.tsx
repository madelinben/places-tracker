import type { GeoJSONSource, Map as MaplibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { LatLng } from "../lib/geo.ts";
import { applyMapTheme, type Detail } from "../lib/mapTheme.ts";
import { PACKS, type PackId, type Place } from "../lib/places.ts";
import type { PlacesData } from "../lib/state.ts";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const COLOUR = Object.fromEntries(PACKS.map((p) => [p.id, p.colour]));
const INITIALS: Record<PackId, string> = { nt: "NT", eh: "EH", rhs: "RHS", museum: "M", town: "T" };

/**
 * A round badge with the collection's initials (not its logo: logos are trademarks of the organisations).
 * Visited = filled with the collection colour; not visited = white with a coloured ring.
 */
function badge(pack: PackId, visited: boolean): ImageData {
  const size = 56; // drawn at 2x and shown at 28 px
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  const colour = COLOUR[pack] ?? "#334155";
  g.beginPath();
  g.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
  g.fillStyle = visited ? colour : "#ffffff";
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = visited ? "#ffffff" : colour;
  g.stroke();
  g.fillStyle = visited ? "#ffffff" : colour;
  g.font = `800 ${INITIALS[pack].length > 2 ? 17 : 21}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(INITIALS[pack], size / 2, size / 2 + 1);
  return g.getImageData(0, 0, size, size);
}

interface Props {
  places: Place[];
  visited: PlacesData["visited"];
  theme: string;
  detail: Detail;
  route?: [LatLng, LatLng];
  onSelect: (id: string) => void;
}

async function loadMaplibre() {
  const maplibregl = await import("maplibre-gl");
  await import("maplibre-gl/dist/maplibre-gl.css");
  return maplibregl;
}

function toGeoJson(places: Place[], visited: PlacesData["visited"]) {
  return {
    type: "FeatureCollection" as const,
    features: places.map((p) => ({
      type: "Feature" as const,
      properties: { id: p.id, pack: p.pack, colour: COLOUR[p.pack], visited: visited[p.id] ? 1 : 0 },
      geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] },
    })),
  };
}

export function MapView({ places, visited, theme, detail, route, onSelect }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MaplibreMap | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [ready, setReady] = useState(false);

  // Map is an external system: create once, tear down on unmount.
  useEffect(() => {
    let cancelled = false;
    let map: MaplibreMap | undefined;
    loadMaplibre().then((maplibregl) => {
      if (cancelled || !el.current) return;
      map = new maplibregl.Map({
        container: el.current,
        style: STYLE,
        center: [-2.5, 54],
        zoom: 5,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      map.on("load", () => {
        if (!map) return;
        map.addSource("pt-places", {
          type: "geojson",
          data: toGeoJson([], {}),
          cluster: true,
          clusterRadius: 36,
          clusterMaxZoom: 10,
        });
        map.addSource("pt-route", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "pt-route",
          type: "line",
          source: "pt-route",
          paint: { "line-color": "#6d28d9", "line-width": 4, "line-dasharray": [2, 1.5] },
        });
        map.addLayer({
          id: "pt-clusters",
          type: "circle",
          source: "pt-places",
          filter: ["has", "point_count"],
          paint: {
            "circle-color": "#334155",
            "circle-radius": 16,
            "circle-stroke-width": 3,
            "circle-stroke-color": "#fff",
          },
        });
        map.addLayer({
          id: "pt-cluster-count",
          type: "symbol",
          source: "pt-places",
          filter: ["has", "point_count"],
          layout: {
            "text-field": "{point_count_abbreviated}",
            "text-size": 12,
            "text-font": ["Noto Sans Bold"],
          },
          paint: { "text-color": "#fff" },
        });
        for (const { id } of PACKS) {
          map.addImage(`pin-${id}-0`, badge(id, false), { pixelRatio: 2 });
          map.addImage(`pin-${id}-1`, badge(id, true), { pixelRatio: 2 });
        }
        map.addLayer({
          id: "pt-pins",
          type: "symbol",
          source: "pt-places",
          filter: ["!", ["has", "point_count"]],
          layout: {
            "icon-image": ["concat", "pin-", ["get", "pack"], "-", ["to-string", ["get", "visited"]]],
            "icon-allow-overlap": true,
            "symbol-sort-key": ["get", "visited"], // visited badges draw on top
          },
        });
        map.on("click", "pt-pins", (e) => {
          const id = e.features?.[0]?.properties?.id;
          if (typeof id === "string") onSelectRef.current(id);
        });
        map.on("click", "pt-clusters", (e) => {
          map?.easeTo({ center: e.lngLat, zoom: (map.getZoom() ?? 5) + 2 });
        });
        for (const l of ["pt-pins", "pt-clusters"]) {
          map.on("mouseenter", l, () => {
            if (map) map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", l, () => {
            if (map) map.getCanvas().style.cursor = "";
          });
        }
        mapRef.current = map;
        setReady(true);
      });
    });
    return () => {
      cancelled = true;
      mapRef.current = null;
      map?.remove();
    };
  }, []);

  useEffect(() => {
    if (ready && mapRef.current) applyMapTheme(mapRef.current, theme, detail);
  }, [ready, theme, detail]);

  useEffect(() => {
    if (ready)
      mapRef.current?.getSource<GeoJSONSource>("pt-places")?.setData(toGeoJson(places, visited));
  }, [ready, places, visited]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const src = map.getSource<GeoJSONSource>("pt-route");
    if (!src) return;
    if (!route) {
      src.setData({ type: "FeatureCollection", features: [] });
      return;
    }
    const coordinates = route.map((p) => [p.lng, p.lat]);
    src.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates } });
    const lngs = coordinates.map((c) => c[0]);
    const lats = coordinates.map((c) => c[1]);
    map.resize(); // container was display:none until this render
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 60 }
    );
  }, [ready, route]);

  return (
    <div
      ref={el}
      role="application"
      aria-label="Map of places. A list of the same places is on the Places tab."
      className="h-full w-full bg-slate-100"
    />
  );
}
