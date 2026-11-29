import { Database, List, Map as MapIcon, Route } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataTab } from "./components/DataTab.tsx";
import { MapView } from "./components/MapView.tsx";
import { PlaceSheet } from "./components/PlaceSheet.tsx";
import { Places } from "./components/Places.tsx";
import { Trip, type RouteView } from "./components/Trip.tsx";
import { haversineKm, nearest } from "./lib/geo.ts";
import type { Detail } from "./lib/mapTheme.ts";
import { loadPack, PACKS, type PackId, type Place } from "./lib/places.ts";
import { EMPTY, parsePlacesData, type PlacesData, type Visit } from "./lib/state.ts";
import { type BeforeExport, load, save } from "./lib/storage.ts";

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
  const [packs, setPacks] = useState(() => Object.fromEntries(PACKS.map((p) => [p.id, [] as Place[]])) as Record<PackId, Place[]>);
  const [enabled, setEnabled] = useState(() => new Set<PackId>(PACKS.filter((p) => p.id !== "museum").map((p) => p.id)));
  const [selected, setSelected] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteView>();
  const [status, setStatus] = useState("");

  // Browser-only state: read after mount to avoid SSR hydration mismatch.
  useEffect(() => {
    setData(parsePlacesData(load<unknown>(KEY, null)) ?? EMPTY);
    setReady(true);
    for (const { id } of PACKS) loadPack(id).then((places) => setPacks((prev) => ({ ...prev, [id]: places })));
  }, []);

  const all = useMemo(() => PACKS.flatMap((p) => packs[p.id]), [packs]);
  const visible = useMemo(() => all.filter((p) => enabled.has(p.pack)), [all, enabled]);
  const selectedPlace = all.find((p) => p.id === selected);

  const update = (next: PlacesData) => {
    setData(next);
    save(KEY, next);
  };

  function toggleVisit(place: Place) {
    const visited = { ...data.visited };
    if (visited[place.id]) delete visited[place.id];
    else visited[place.id] = { date: today(), via: "manual" };
    update({ ...data, visited });
  }

  function toggleWant(place: Place) {
    const want = { ...data.want };
    if (want[place.id]) delete want[place.id];
    else want[place.id] = true;
    update({ ...data, want });
  }

  function editVisit(id: string, patch: Partial<Visit>) {
    const v = data.visited[id];
    if (v) update({ ...data, visited: { ...data.visited, [id]: { ...v, ...patch } } });
  }

  function locate(checkin = false) {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        update({ ...data, home: here });
        const near = checkin ? nearest(here, all) : undefined;
        if (near && haversineKm(here, near.item) <= CHECKIN_KM && !data.visited[near.item.id]) {
          update({ ...data, home: here, visited: { ...data.visited, [near.item.id]: { date: today(), via: "checkin" } } });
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
            visited={data.visited}
            theme={data.theme}
            detail={data.detail as Detail}
            route={route?.points}
            stops={route?.stops}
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
              visit={data.visited[selectedPlace.id]}
              wanted={!!data.want[selectedPlace.id]}
              onWant={() => toggleWant(selectedPlace)}
              onEdit={(patch) => editVisit(selectedPlace.id, patch)}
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
                  visited={data.visited}
                  from={data.home}
                  memberships={data.memberships}
                  onToggleMember={(id) =>
                    update({
                      ...data,
                      memberships: data.memberships.includes(id) ? data.memberships.filter((m) => m !== id) : [...data.memberships, id],
                    })
                  }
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
                  all={all}
                  data={data}
                  onChange={update}
                  onMarkVisited={(ids) => {
                    const visited = { ...data.visited };
                    for (const id of ids) visited[id] ??= { date: today(), via: "manual" };
                    update({ ...data, visited });
                  }}
                  onShow={(r) => {
                    setRoute(r);
                    setTab("map");
                  }}
                />
              )}
              {tab === "data" && <DataTab data={data} places={all} onChange={update} beforeExport={beforeExport} />}
              <p className="mt-6 text-xs text-slate-600">
                Place data © OpenStreetMap contributors (ODbL). Not affiliated with the National Trust, English Heritage or
                the RHS.
              </p>
            </div>
          </div>
        )}
      </div>
      <nav aria-label="Places tracker" className="grid grid-cols-4 gap-1 border-t border-slate-200 bg-white p-1.5">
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
