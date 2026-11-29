import type { GeoJSONSource, Map as MaplibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { LatLng } from "../lib/geo.ts";
import { applyMapTheme, type Detail } from "../lib/mapTheme.ts";
import { PACKS, type Place } from "../lib/places.ts";
import type { PlacesData } from "../lib/state.ts";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const COLOUR = Object.fromEntries(PACKS.map((p) => [p.id, p.colour]));

interface Props {
  places: Place[];
  visited: PlacesData["visited"];
  theme: string;
  detail: Detail;
  route?: LatLng[];
  /** numbered markers along the route */
  stops?: Place[];
  onSelect: (id: string) => void;
}

async function loadMaplibre() {
  const maplibregl = await import("maplibre-gl");
  await import("maplibre-gl/dist/maplibre-gl.css");
  return maplibregl.default;
}

function toGeoJson(places: Place[], visited: PlacesData["visited"]) {
  return {
    type: "FeatureCollection" as const,
    features: places.map((p) => ({
      type: "Feature" as const,
      properties: { id: p.id, colour: COLOUR[p.pack], visited: visited[p.id] ? 1 : 0 },
      geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] },
    })),
  };
}

export function MapView({ places, visited, theme, detail, route, stops, onSelect }: Props) {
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
        map.addSource("pt-route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        map.addSource("pt-stops", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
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
          paint: { "circle-color": "#334155", "circle-radius": 16, "circle-stroke-width": 3, "circle-stroke-color": "#fff" },
        });
        map.addLayer({
          id: "pt-cluster-count",
          type: "symbol",
          source: "pt-places",
          filter: ["has", "point_count"],
          layout: { "text-field": "{point_count_abbreviated}", "text-size": 12, "text-font": ["Noto Sans Bold"] },
          paint: { "text-color": "#fff" },
        });
        map.addLayer({
          id: "pt-pins",
          type: "circle",
          source: "pt-places",
          filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-radius": ["case", ["==", ["get", "visited"], 1], 9, 6],
            "circle-color": ["case", ["==", ["get", "visited"], 1], ["get", "colour"], "#ffffff"],
            "circle-stroke-color": ["case", ["==", ["get", "visited"], 1], "#ffffff", ["get", "colour"]],
            "circle-stroke-width": 3,
          },
        });
        map.addLayer({
          id: "pt-stops",
          type: "circle",
          source: "pt-stops",
          paint: { "circle-radius": 12, "circle-color": "#6d28d9", "circle-stroke-width": 2, "circle-stroke-color": "#fff" },
        });
        map.addLayer({
          id: "pt-stop-n",
          type: "symbol",
          source: "pt-stops",
          layout: { "text-field": "{n}", "text-size": 12, "text-font": ["Noto Sans Bold"], "text-allow-overlap": true },
          paint: { "text-color": "#fff" },
        });
        map.on("click", "pt-pins", (e) => {
          const id = e.features?.[0]?.properties?.id;
          if (typeof id === "string") onSelectRef.current(id);
        });
        map.on("click", "pt-clusters", (e) => {
          map?.easeTo({ center: e.lngLat, zoom: (map.getZoom() ?? 5) + 2 });
        });
        for (const l of ["pt-pins", "pt-clusters"]) {
          map.on("mouseenter", l, () => map && (map.getCanvas().style.cursor = "pointer"));
          map.on("mouseleave", l, () => map && (map.getCanvas().style.cursor = ""));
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
    if (ready) mapRef.current?.getSource<GeoJSONSource>("pt-places")?.setData(toGeoJson(places, visited));
  }, [ready, places, visited]);

  useEffect(() => {
    if (!ready) return;
    mapRef.current?.getSource<GeoJSONSource>("pt-stops")?.setData({
      type: "FeatureCollection",
      features: (stops ?? []).map((p, i) => ({
        type: "Feature" as const,
        properties: { n: i + 1 },
        geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] },
      })),
    });
  }, [ready, stops]);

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
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 60 });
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
