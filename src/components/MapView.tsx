import type { GeoJSONSource, Map as MaplibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { LatLng } from "../lib/geo.ts";
import { applyMapTheme, type Detail } from "../lib/mapTheme.ts";
import { isList, PACKS, type Place } from "../lib/places.ts";
import type { PlacesData } from "../lib/state.ts";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const COLOUR = Object.fromEntries(PACKS.map((p) => [p.id, p.colour]));

interface Props {
  places: Place[];
  visited: PlacesData["visited"];
  theme: string;
  detail: Detail;
  route?: [LatLng, LatLng];
  /** place to bring into view, e.g. the one opened from a link */
  focus?: LatLng;
  onSelect: (id: string) => void;
}

async function loadMaplibre() {
  const maplibregl = await import("maplibre-gl");
  // maplibre-gl 6+ loads its worker from a separate file. A bundler does not find that
  // file by itself, so the GeoJSON worker never started and no pins were drawn. Ship it.
  const { default: workerUrl } = await import("maplibre-gl/dist/maplibre-gl-worker.mjs?url");
  maplibregl.setWorkerUrl(workerUrl);
  await import("maplibre-gl/dist/maplibre-gl.css");
  return maplibregl;
}

const GUIDE_COLOUR = COLOUR.mystery ?? "#00838f";
const GUIDE_DONE_COLOUR = "#1b7f3b";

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

export function MapView({ places, visited, theme, detail, route, focus, onSelect }: Props) {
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
        // List items (guides) are few and each one matters: no clustering, own pin icon
        map.addSource("pt-guides", { type: "geojson", data: toGeoJson([], {}) });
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
        map.addLayer({
          id: "pt-pins",
          type: "circle",
          source: "pt-places",
          filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-radius": ["case", ["==", ["get", "visited"], 1], 9, 6],
            "circle-color": ["case", ["==", ["get", "visited"], 1], ["get", "colour"], "#ffffff"],
            "circle-stroke-color": [
              "case",
              ["==", ["get", "visited"], 1],
              "#ffffff",
              ["get", "colour"],
            ],
            "circle-stroke-width": 3,
          },
        });
        // Same approach as the other pins (and as strava-stats): plain circles with a white edge.
        // Bigger than the other pins; completed guides are green with a white centre dot.
        map.addLayer({
          id: "pt-guides",
          type: "circle",
          source: "pt-guides",
          paint: {
            "circle-radius": 11,
            "circle-color": ["case", ["==", ["get", "visited"], 1], GUIDE_DONE_COLOUR, GUIDE_COLOUR],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 3,
          },
        });
        map.addLayer({
          id: "pt-guides-done",
          type: "circle",
          source: "pt-guides",
          filter: ["==", ["get", "visited"], 1],
          paint: { "circle-radius": 4, "circle-color": "#ffffff" },
        });
        // Status for tests: how many guide pins the map has actually drawn in view
        let renders = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const report = () => {
          timer = undefined;
          if (!el.current || !map) return;
          const ids = (list: { properties?: Record<string, unknown> | null }[]) =>
            String(new Set(list.map((f) => f.properties?.id)).size);
          const d = el.current.dataset;
          d.mapRenders = String(renders);
          d.srcLoaded = `${map.isSourceLoaded("pt-guides")}/${map.isSourceLoaded("pt-places")}`;
          d.layers = [map.getLayer("pt-guides") ? "g" : "-", map.getLayer("pt-pins") ? "p" : "-"].join("");
          d.guidesRendered = ids(map.queryRenderedFeatures({ layers: ["pt-guides"] }));
          d.guidesInSource = ids(map.querySourceFeatures("pt-guides"));
          d.pinsRendered = ids(map.queryRenderedFeatures({ layers: ["pt-pins", "pt-clusters"] }));
          d.mapView = `${map.getZoom().toFixed(1)}@${map.getCenter().lng.toFixed(1)},${map.getCenter().lat.toFixed(1)} ${map.getCanvas().width}x${map.getCanvas().height}`;
        };
        map.on("error", (e) => {
          if (el.current) el.current.dataset.mapError = String(e.error?.message ?? e).slice(0, 160);
        });
        map.on("render", () => {
          renders++;
          if (timer === undefined) timer = setTimeout(report, 300);
        });
        map.on("click", "pt-guides", (e) => {
          const id = e.features?.[0]?.properties?.id;
          if (typeof id === "string") onSelectRef.current(id);
        });
        map.on("click", "pt-pins", (e) => {
          const id = e.features?.[0]?.properties?.id;
          if (typeof id === "string") onSelectRef.current(id);
        });
        map.on("click", "pt-clusters", (e) => {
          map?.easeTo({ center: e.lngLat, zoom: (map.getZoom() ?? 5) + 2 });
        });
        for (const l of ["pt-pins", "pt-clusters", "pt-guides"]) {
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
    if (!ready) return;
    const map = mapRef.current;
    map?.getSource<GeoJSONSource>("pt-places")?.setData(toGeoJson(places.filter((p) => !isList(p)), visited));
    const guides = places.filter(isList);
    map?.getSource<GeoJSONSource>("pt-guides")?.setData(toGeoJson(guides, visited));
    if (el.current) {
      el.current.dataset.pins = String(places.length - guides.length);
      el.current.dataset.guides = String(guides.length);
      el.current.dataset.guidesDone = String(guides.filter((p) => visited[p.id]).length);
    }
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

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focus) return;
    map.resize(); // container may have been display:none
    map.easeTo({ center: [focus.lng, focus.lat], zoom: Math.max(map.getZoom(), 13) });
  }, [ready, focus]);

  return (
    <div
      ref={el}
      role="application"
      aria-label="Map of places. A list of the same places is on the Places tab."
      className="h-full w-full bg-slate-100"
    />
  );
}
