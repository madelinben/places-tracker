import { Database, List, Map as MapIcon, RefreshCw, Route, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataTab } from "./components/DataTab.tsx";
import { GuideList } from "./components/GuideList.tsx";
import { MapFilters, type Status } from "./components/MapFilters.tsx";
import { MapView } from "./components/MapView.tsx";
import { PlaceSheet } from "./components/PlaceSheet.tsx";
import { Places } from "./components/Places.tsx";
import { Trip } from "./components/Trip.tsx";
import { haversineKm, type LatLng, nearest } from "./lib/geo.ts";
import type { Detail } from "./lib/mapTheme.ts";
import { autoMatchable, loadPack, PACKS, type PackId, type Place } from "./lib/places.ts";
import { parseRoute, type Route as AppRoute, routeHash, samePath } from "./lib/route.ts";
import {
  daysSince,
  EMPTY,
  type PlacesData,
  parsePlacesData,
  UPDATE_AFTER_DAYS,
} from "./lib/state.ts";
import { type BeforeExport, load, save } from "./lib/storage.ts";

const KEY = "places-tracker";
const CHECKIN_KM = 0.5;
const TABS = [
  { id: "map", label: "Map", Icon: MapIcon },
  { id: "places", label: "Places", Icon: List },
  { id: "trip", label: "Trip", Icon: Route },
  { id: "import", label: "Import", Icon: Database },
] as const;
type Tab = (typeof TABS)[number]["id"];

const today = () => new Date().toISOString().slice(0, 10);

interface AppProps {
  beforeExport?: BeforeExport;
  /**
   * Read and write shareable links in the URL hash (#/places?q=..., #/place/<id>, ...).
   * Off by default so a host app's own router is left alone; the standalone site turns it on.
   */
  syncUrl?: boolean;
}

export function PlacesTrackerApp({ beforeExport, syncUrl = false }: AppProps) {
  const [tab, setTab] = useState<Tab>("map");
  /** last deep link opened: seeds the Places search and Trip towns */
  const [link, setLink] = useState<AppRoute>({ tab: "map" });
  const [hideReminder, setHideReminder] = useState(false);
  /** map overlay: show only done or to-do pins */
  const [mapStatus, setMapStatus] = useState<Status>("all");
  /** set list open on the Places tab (a pack id), e.g. "mystery" */
  const [list, setList] = useState<PackId | null>(null);
  const [data, setData] = useState<PlacesData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [packs, setPacks] = useState<Record<PackId, Place[]>>({
    nt: [],
    eh: [],
    rhs: [],
    museum: [],
    town: [],
    mystery: [],
  });
  const [enabled, setEnabled] = useState(
    () => new Set<PackId>(PACKS.filter((p) => p.id !== "museum").map((p) => p.id))
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [route, setRoute] = useState<[LatLng, LatLng]>();
  const [status, setStatus] = useState("");

  // Browser-only state: read after mount to avoid SSR hydration mismatch.
  useEffect(() => {
    setData(parsePlacesData(load<unknown>(KEY, null)) ?? EMPTY);
    setReady(true);
    if (syncUrl) openLink(parseRoute(location.hash));
    for (const { id } of PACKS)
      loadPack(id).then((places) => setPacks((prev) => ({ ...prev, [id]: places })));
    // Back/forward and links opened while the app is already showing
    const onHash = () => openLink(parseRoute(location.hash));
    if (syncUrl) addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, [syncUrl]);

  function togglePack(id: PackId) {
    setEnabled((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function openLink(r: AppRoute) {
    setLink(r);
    setTab(r.tab);
    setSelected(r.place ?? null);
    setList(PACKS.find((p) => p.id === r.list && p.kind === "list")?.id ?? null);
  }

  /** Show a place on the map, turning its pack on first if it was hidden. */
  function showOnMap(place: Place) {
    setEnabled((prev) => (prev.has(place.pack) ? prev : new Set(prev).add(place.pack)));
    setSelected(place.id);
    setTab("map");
  }

  // Keep the URL in step with what is on screen, so it can be shared or bookmarked.
  useEffect(() => {
    if (!syncUrl || !ready) return;
    const hash = routeHash({
      tab,
      place: tab === "map" ? (selected ?? undefined) : undefined,
      list: tab === "places" ? (list ?? undefined) : undefined,
    });
    if (samePath(location.hash, hash)) return;
    // First load with no link: name the view without adding a Back step
    if (!location.hash) history.replaceState(null, "", hash);
    else history.pushState(null, "", hash);
  }, [syncUrl, ready, tab, selected, list]);

  const all = useMemo(() => PACKS.flatMap((p) => packs[p.id]), [packs]);
  const visible = useMemo(() => all.filter((p) => enabled.has(p.pack)), [all, enabled]);
  // Lists (e.g. Mystery Guides) are ticked by hand: passing a start point is not finishing it.
  const matchable = useMemo(() => autoMatchable(all), [all]);
  const mapPlaces = useMemo(
    () =>
      mapStatus === "all"
        ? visible
        : visible.filter((p) => (mapStatus === "done") === !!data.visited[p.id]),
    [visible, mapStatus, data.visited]
  );
  const counts = useMemo(
    () =>
      Object.fromEntries(
        PACKS.map((p) => [
          p.id,
          {
            total: packs[p.id].length,
            done: packs[p.id].filter((x) => data.visited[x.id]).length,
          },
        ])
      ) as Record<PackId, { total: number; done: number }>,
    [packs, data.visited]
  );
  const selectedPlace = all.find((p) => p.id === selected);
  const listPack = PACKS.find((p) => p.id === list && p.kind === "list");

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

  function locate(checkin = false) {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        update({ ...data, home: here });
        const near = checkin ? nearest(here, matchable) : undefined;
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
      {data.lastImport &&
        !hideReminder &&
        tab !== "import" &&
        daysSince(data.lastImport.at) >= UPDATE_AFTER_DAYS && (
          <div
            role="region"
            aria-label="Update reminder"
            className="mx-3 mt-2 flex items-center gap-2 rounded-xl bg-amber-50 p-2 pl-3 text-sm text-amber-950 ring-1 ring-amber-300"
          >
            <RefreshCw size={16} aria-hidden="true" className="shrink-0" />
            <span className="min-w-0 flex-1">
              Last import was {daysSince(data.lastImport.at)} days ago.
            </span>
            <button
              type="button"
              onClick={() => setTab("import")}
              className="min-h-11 shrink-0 rounded-lg px-2 font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              Update now
            </button>
            <button
              type="button"
              aria-label="Hide reminder"
              onClick={() => setHideReminder(true)}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      <div className="relative min-h-0 flex-1">
        <div className={tab === "map" ? "h-full" : "hidden"}>
          <MapView
            places={mapPlaces}
            visited={data.visited}
            theme={data.theme}
            detail={data.detail as Detail}
            route={route}
            focus={selectedPlace}
            onSelect={setSelected}
          />
          <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() => locate(true)}
              className="min-h-11 rounded-xl bg-white px-3 text-sm font-bold shadow ring-1 ring-slate-300 focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              I'm here
            </button>
            <MapFilters
              enabled={enabled}
              counts={counts}
              status={mapStatus}
              onToggle={togglePack}
              onAll={(on) => setEnabled(on ? new Set(PACKS.map((p) => p.id)) : new Set())}
              onStatus={setMapStatus}
            />
          </div>
          {selectedPlace && (
            <PlaceSheet
              place={selectedPlace}
              visit={data.visited[selectedPlace.id]}
              onToggle={() => toggleVisit(selectedPlace)}
              onClose={() => setSelected(null)}
              shareUrl={
                syncUrl
                  ? `${location.href.split("#")[0]}${routeHash({ tab: "map", place: selectedPlace.id })}`
                  : undefined
              }
            />
          )}
        </div>
        {tab !== "map" && (
          <div className="h-full overflow-y-auto">
            <div className="mx-auto max-w-2xl p-4">
              {tab === "places" && listPack && (
                <GuideList
                  label={listPack.label}
                  colour={listPack.colour}
                  packId={listPack.id}
                  places={packs[listPack.id]}
                  visited={data.visited}
                  onMap={enabled.has(listPack.id)}
                  onToggleOnMap={() => togglePack(listPack.id)}
                  onToggleVisit={toggleVisit}
                  onShow={showOnMap}
                  onBack={() => setList(null)}
                />
              )}
              {tab === "places" && !listPack && (
                <Places
                  key={link.q ?? ""}
                  initialQuery={link.q}
                  onShow={showOnMap}
                  onOpenList={setList}
                  packs={packs}
                  enabled={enabled}
                  visited={data.visited}
                  from={data.home}
                  onTogglePack={togglePack}
                  onToggleVisit={toggleVisit}
                  onLocate={() => locate()}
                />
              )}
              {tab === "trip" && (
                <Trip
                  key={`${link.from}>${link.to}`}
                  initialFrom={link.from}
                  initialTo={link.to}
                  towns={packs.town}
                  candidates={visible}
                  visited={data.visited}
                  onShow={(r) => {
                    setRoute(r);
                    setTab("map");
                  }}
                />
              )}
              {tab === "import" && (
                <DataTab
                  data={data}
                  places={matchable}
                  onChange={update}
                  beforeExport={beforeExport}
                />
              )}
              <p className="mt-6 text-xs text-slate-600">
                Place data © OpenStreetMap contributors (ODbL). Not affiliated with the National
                Trust, English Heritage, the RHS or Mystery Guides.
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
            onClick={() => {
              setTab(id);
              setList(null);
            }}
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
