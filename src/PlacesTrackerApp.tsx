import { Database, List, Map as MapIcon, Route } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataTab } from "./components/DataTab.tsx";
import { MapView } from "./components/MapView.tsx";
import { PlaceSheet } from "./components/PlaceSheet.tsx";
import { Places } from "./components/Places.tsx";
import { Trip } from "./components/Trip.tsx";
import { haversineKm, type LatLng, nearest } from "./lib/geo.ts";
import type { Detail } from "./lib/mapTheme.ts";
import { loadPack, PACKS, type PackId, type Place } from "./lib/places.ts";
import { EMPTY, type PlacesData, parsePlacesData } from "./lib/state.ts";
import { fetchSharedVisits, mergeShared, sharedOnly } from "./lib/sharedVisits.ts";
import { type BeforeExport, load, save } from "./lib/storage.ts";
import { sameTrip } from "./lib/trips.ts";

const KEY = "places-tracker";
const CHECKIN_KM = 0.5;
const TABS = [
  { id: "map", label: "Map", Icon: MapIcon },
  { id: "places", label: "Places", Icon: List },
  { id: "trip", label: "Trip", Icon: Route },
  { id: "data", label: "Import", Icon: Database },
] as const;
type Tab = (typeof TABS)[number]["id"];

const today = () => new Date().toISOString().slice(0, 10);

export function PlacesTrackerApp({ beforeExport }: { beforeExport?: BeforeExport }) {
  const [tab, setTab] = useState<Tab>("map");
  const [data, setData] = useState<PlacesData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [packs, setPacks] = useState<Record<PackId, Place[]>>({
    nt: [],
    eh: [],
    rhs: [],
    museum: [],
    town: [],
  });
  const [enabled, setEnabled] = useState(
    () => new Set<PackId>(PACKS.filter((p) => p.id !== "museum").map((p) => p.id))
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [route, setRoute] = useState<[LatLng, LatLng]>();
  const [status, setStatus] = useState("");
  const [shared, setShared] = useState<PlacesData["visited"]>({});

  // Browser-only state: read after mount to avoid SSR hydration mismatch.
  useEffect(() => {
    setData(parsePlacesData(load<unknown>(KEY, null)) ?? EMPTY);
    setReady(true);
    void fetchSharedVisits(`${import.meta.env.BASE_URL}visits.json`).then(setShared);
    for (const { id } of PACKS)
      loadPack(id).then((places) => setPacks((prev) => ({ ...prev, [id]: places })));
  }, []);

  const all = useMemo(() => PACKS.flatMap((p) => packs[p.id]), [packs]);
  const visible = useMemo(() => all.filter((p) => enabled.has(p.pack)), [all, enabled]);
  const selectedPlace = all.find((p) => p.id === selected);
  // Visits from the committed visits.json plus the ones marked in this browser (the browser wins).
  const visited = useMemo(() => mergeShared(data.visited, shared), [data.visited, shared]);
  const lockedIds = useMemo(() => sharedOnly(data.visited, shared), [data.visited, shared]);

  const update = (next: PlacesData) => {
    setData(next);
    save(KEY, next);
  };

  function toggleVisit(place: Place) {
    if (lockedIds.has(place.id)) return; // comes from visits.json: edit that file instead
    const next = { ...data.visited };
    if (next[place.id]) delete next[place.id];
    else next[place.id] = { date: today(), via: "manual" };
    update({ ...data, visited: next });
  }

  function locate(checkin = false) {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        update({ ...data, home: here });
        const near = checkin ? nearest(here, all) : undefined;
        if (near && haversineKm(here, near.item) <= CHECKIN_KM && !data.visited[near.item.id]) {
          update({
            ...data,
            home: here,
            visited: { ...data.visited, [near.item.id]: { date: today(), via: "checkin" } },
          });
          setStatus(`Checked in at ${near.item.name}.`);
        }
      },
      () => setStatus("Location unavailable. Allow location access to sort by distance.")
    );
  }

  if (!ready) return <div className="h-full animate-pulse bg-slate-100" />;

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      <p role="status" className="px-4 pt-2 text-sm font-semibold text-emerald-800 empty:hidden">
        {status}
      </p>
      <div className="relative min-h-0 flex-1">
        <div className={tab === "map" ? "h-full" : "hidden"}>
          <MapView
            places={visible}
            visited={visited}
            theme={data.theme}
            detail={data.detail as Detail}
            route={route}
            onSelect={setSelected}
          />
          <button
            type="button"
            onClick={() => locate(true)}
            className="absolute left-3 top-3 min-h-11 rounded-xl bg-white px-3 text-sm font-bold shadow ring-1 ring-slate-300 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            I'm here
          </button>
          {selectedPlace && (
            <PlaceSheet
              place={selectedPlace}
              visit={visited[selectedPlace.id]}
              trip={sameTrip(visited, selectedPlace.id, all)}
              locked={lockedIds.has(selectedPlace.id)}
              onToggle={() => toggleVisit(selectedPlace)}
              onClose={() => setSelected(null)}
            />
          )}
        </div>
        {tab !== "map" && (
          <div className="h-full overflow-y-auto">
            <div className="mx-auto max-w-2xl p-4">
              {tab === "places" && (
                <Places
                  packs={packs}
                  enabled={enabled}
                  visited={visited}
                  from={data.home}
                  onTogglePack={(id) =>
                    setEnabled((prev) => {
                      const next = new Set(prev);
                      next.has(id) ? next.delete(id) : next.add(id);
                      return next;
                    })
                  }
                  onToggleVisit={toggleVisit}
                  onLocate={() => locate()}
                />
              )}
              {tab === "trip" && (
                <Trip
                  towns={packs.town}
                  candidates={visible}
                  visited={visited}
                  onShow={(r) => {
                    setRoute(r);
                    setTab("map");
                  }}
                />
              )}
              {tab === "data" && (
                <DataTab data={data} places={all} onChange={update} beforeExport={beforeExport} />
              )}
              <p className="mt-6 text-xs text-slate-600">
                Place data © OpenStreetMap contributors (ODbL). Not affiliated with the National
                Trust, English Heritage or the RHS.
              </p>
            </div>
          </div>
        )}
      </div>
      <nav
        aria-label="Places tracker"
        className="grid grid-cols-4 gap-1 border-t border-slate-200 bg-white p-1.5"
      >
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
            className={`flex min-h-12 flex-col items-center justify-center rounded-xl text-xs font-extrabold transition active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              tab === id ? "bg-emerald-700 text-white" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
