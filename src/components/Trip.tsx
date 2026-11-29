import { Copy, Download, ExternalLink, MapPinned, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { LatLng } from "../lib/geo.ts";
import type { Place } from "../lib/places.ts";
import type { PlacesData, Trip as TripT, Waypoint } from "../lib/state.ts";
import {
  bestStops,
  googleMapsUrls,
  itinerary,
  MEMBER_BONUS_KM,
  orderStops,
  routeKm,
  splitDays,
  stopsAlongRoute,
  toGpx,
  WANT_BONUS_KM,
} from "../lib/trip.ts";
import { card, field, ghost, primary } from "./ui.ts";

export interface RouteView {
  points: LatLng[];
  stops: Place[];
}

interface Props {
  towns: Place[];
  /** all places, whatever the map filter */
  all: Place[];
  data: PlacesData;
  onChange: (next: PlacesData) => void;
  onShow: (route: RouteView) => void;
  onMarkVisited: (ids: string[]) => void;
}

const newTrip = (home?: LatLng): TripT => ({
  id: crypto.randomUUID(),
  name: "New trip",
  waypoints: home ? [{ label: "My location", ...home }] : [],
  stops: [],
  corridorKm: 15,
  created: new Date().toISOString().slice(0, 10),
});

const download = (name: string, text: string, type: string) => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

export function Trip({ towns, all, data, onChange, onShow, onMarkVisited }: Props) {
  const [activeId, setActiveId] = useState<string>();
  const trip = data.trips.find((t) => t.id === activeId);
  const save = (next: TripT) => onChange({ ...data, trips: data.trips.map((t) => (t.id === next.id ? next : t)) });
  const remove = (id: string) => {
    onChange({ ...data, trips: data.trips.filter((t) => t.id !== id) });
    setActiveId(undefined);
  };

  if (!trip) {
    return (
      <div className="flex flex-col gap-3">
        <button
          type="button"
          className={primary}
          onClick={() => {
            const t = newTrip(data.home);
            onChange({ ...data, trips: [t, ...data.trips] });
            setActiveId(t.id);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          New trip
        </button>
        <ul className="flex flex-col gap-1.5" aria-label="Saved trips">
          {data.trips.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => setActiveId(t.id)} className={`${card} w-full text-left`}>
                <span className="block text-sm font-bold text-slate-900">
                  {t.name} {t.done && "(done)"}
                </span>
                <span className="text-xs text-slate-600">
                  {t.waypoints.map((w) => w.label).join(" > ") || "no route yet"} · {t.stops.length} stops
                </span>
              </button>
            </li>
          ))}
          {data.trips.length === 0 && <li className="text-sm text-slate-700">No trips yet. Plan one, or several.</li>}
        </ul>
        <p className="text-xs text-slate-600">Straight-line corridor, not road distance. Check the route before you set off.</p>
      </div>
    );
  }

  return (
    <Editor
      key={trip.id}
      trip={trip}
      towns={towns}
      all={all}
      data={data}
      onSave={save}
      onBack={() => setActiveId(undefined)}
      onDelete={() => remove(trip.id)}
      onDuplicate={() => {
        const t = { ...trip, id: crypto.randomUUID(), name: `${trip.name} copy`, done: false };
        onChange({ ...data, trips: [t, ...data.trips] });
        setActiveId(t.id);
      }}
      onShow={onShow}
      onMarkVisited={onMarkVisited}
    />
  );
}

interface EditorProps extends Omit<Props, "onChange"> {
  trip: TripT;
  onSave: (t: TripT) => void;
  onBack: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

function Editor({ trip, towns, all, data, onSave, onBack, onDelete, onDuplicate, onShow, onMarkVisited }: EditorProps) {
  const [wp, setWp] = useState("");
  const [msg, setMsg] = useState("");
  const [showVisited, setShowVisited] = useState(false);
  const [max, setMax] = useState(8);
  const [dayKm, setDayKm] = useState(250);

  const byId = new Map(all.map((p) => [p.id, p]));
  const route = trip.waypoints;
  const chosen = trip.stops.flatMap((id) => byId.get(id) ?? []);
  const bonus = (p: Place) => (data.want[p.id] ? WANT_BONUS_KM : 0) + (data.memberships.includes(p.pack) ? MEMBER_BONUS_KM : 0);
  const pool = all.filter((p) => p.pack !== "town" && (showVisited || !data.visited[p.id]));
  const found = stopsAlongRoute(route, pool, trip.corridorKm);
  const best = bestStops(found, max, bonus);
  const chosenSet = new Set(trip.stops);
  // chosen first (route order), then remaining suggestions
  const list = [...chosen.map((place) => found.find((f) => f.place.id === place.id) ?? { place, offKm: 0, alongKm: 0, detourKm: 0 }), ...best.filter((s) => !chosenSet.has(s.place.id))];

  const setStops = (ids: string[]) => {
    const ordered = orderStops(route, ids.flatMap((id) => byId.get(id) ?? []));
    onSave({ ...trip, stops: ordered.map((p) => p.id) });
  };
  const toggle = (id: string) => setStops(chosenSet.has(id) ? trip.stops.filter((s) => s !== id) : [...trip.stops, id]);

  function addWaypoint() {
    const q = wp.trim().toLowerCase();
    let w: Waypoint | undefined;
    if (q === "my location" && data.home) w = { label: "My location", ...data.home };
    else {
      const hit = towns.find((t) => t.name.toLowerCase() === q) ?? all.find((p) => p.name.toLowerCase() === q);
      if (hit) w = { label: hit.name, lat: hit.lat, lng: hit.lng };
    }
    if (!w) return setMsg("Pick a town from the suggestions, a place name, or My location.");
    setMsg("");
    setWp("");
    onSave({ ...trip, waypoints: [...trip.waypoints, w] });
  }

  const moveWp = (i: number, d: -1 | 1) => {
    const w = [...trip.waypoints];
    [w[i], w[i + d]] = [w[i + d], w[i]];
    onSave({ ...trip, waypoints: w });
  };

  const ready = route.length >= 2;
  const path: (LatLng & { label: string })[] = ready
    ? [route[0], ...chosen.map((p) => ({ lat: p.lat, lng: p.lng, label: p.name })), ...route.slice(1)]
    : [];
  const days = ready ? splitDays(route[0], chosen, dayKm) : [];
  const text = itinerary(
    trip.name,
    days.map((d, i) => ({ label: `Day ${i + 1}`, stops: d.map((p) => p.name) }))
  );

  return (
    <div className="flex flex-col gap-4">
      <datalist id="trip-towns">
        {towns.map((t) => (
          <option key={t.id} value={t.name} />
        ))}
        {data.home && <option value="My location" />}
      </datalist>
      <button type="button" onClick={onBack} className={`${ghost} self-start`}>
        All trips
      </button>
      <section aria-labelledby="trip-h" className={`${card} flex flex-col gap-3`}>
        <h2 id="trip-h" className="sr-only">
          Edit trip
        </h2>
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
          Name
          <input className={field} value={trip.name} onChange={(e) => onSave({ ...trip, name: e.target.value })} />
        </label>
        <ol className="flex flex-col gap-1" aria-label="Waypoints in order">
          {route.map((w, i) => (
            <li key={`${w.label}-${i}`} className="flex items-center gap-1 text-sm">
              <span className="min-w-0 flex-1 truncate font-semibold">
                {i + 1}. {w.label}
              </span>
              <button type="button" className={ghost} disabled={i === 0} onClick={() => moveWp(i, -1)} aria-label={`Move ${w.label} up`}>
                ↑
              </button>
              <button type="button" className={ghost} disabled={i === route.length - 1} onClick={() => moveWp(i, 1)} aria-label={`Move ${w.label} down`}>
                ↓
              </button>
              <button
                type="button"
                className={ghost}
                aria-label={`Remove ${w.label}`}
                onClick={() => onSave({ ...trip, waypoints: route.filter((_, j) => j !== i) })}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        <div className="flex gap-2">
          <input
            className={`${field} min-w-0 flex-1`}
            list="trip-towns"
            aria-label="Add waypoint"
            placeholder="Add a town, place or My location"
            value={wp}
            onChange={(e) => setWp(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addWaypoint()}
          />
          <button type="button" className={primary} onClick={addWaypoint}>
            Add
          </button>
        </div>
        {data.trips.length > 1 && (
          <select
            aria-label="Append another trip's waypoints"
            className={field}
            value=""
            onChange={(e) => {
              const other = data.trips.find((t) => t.id === e.target.value);
              if (other) onSave({ ...trip, waypoints: [...trip.waypoints, ...other.waypoints] });
            }}
          >
            <option value="">Combine: append waypoints from another trip</option>
            {data.trips.filter((t) => t.id !== trip.id).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
        <p role="status" className="text-sm text-rose-800 empty:hidden">
          {msg}
        </p>
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
          Max detour from the route: {trip.corridorKm} km
          <input type="range" min={3} max={50} value={trip.corridorKm} onChange={(e) => onSave({ ...trip, corridorKm: Number(e.target.value) })} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
          Suggestions: {max}
          <input type="range" min={1} max={20} value={max} onChange={(e) => setMax(Number(e.target.value))} />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-800">
          <input type="checkbox" className="size-5" checked={showVisited} onChange={(e) => setShowVisited(e.target.checked)} />
          Include places I have visited
        </label>
      </section>

      {ready ? (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={ghost} onClick={() => setStops(best.map((s) => s.place.id))}>
              Pick best {best.length}
            </button>
            <button type="button" className={ghost} onClick={() => setStops([])}>
              Clear stops
            </button>
          </div>
          <ol className="flex flex-col gap-1.5" aria-label="Stops in route order">
            {list.map((s, i) => (
              <li key={s.place.id} className="flex items-center gap-3 rounded-xl bg-white p-2 pr-3 ring-1 ring-slate-200">
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  checked={chosenSet.has(s.place.id)}
                  onChange={() => toggle(s.place.id)}
                  aria-label={`Include ${s.place.name}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    {i + 1}. {s.place.name} {data.want[s.place.id] && "★"}
                  </span>
                  <span className="text-xs text-slate-600">
                    {Math.round(s.alongKm)} km along, {Math.round(s.offKm)} km off the line
                  </span>
                </span>
              </li>
            ))}
            {list.length === 0 && <li className="text-sm text-slate-700">No places in that corridor. Widen the detour.</li>}
          </ol>

          <section aria-labelledby="days-h" className={`${card} flex flex-col gap-2`}>
            <h3 id="days-h" className="text-sm font-bold text-slate-900">
              Days (about {Math.round(routeKm(path))} km by road, estimate)
            </h3>
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
              Max driving per day: {dayKm} km
              <input type="range" min={50} max={600} step={10} value={dayKm} onChange={(e) => setDayKm(Number(e.target.value))} />
            </label>
            {days.map((d, i) => (
              <p key={i} className="text-sm text-slate-800">
                <b>Day {i + 1}:</b> {d.map((p) => p.name).join(", ") || "no stops"}
              </p>
            ))}
          </section>

          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={() => onShow({ points: path, stops: chosen })}>
              <MapPinned size={16} aria-hidden="true" />
              Show on map
            </button>
            {googleMapsUrls(path).map((u, i, a) => (
              <a key={u} className={ghost} href={u} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={16} aria-hidden="true" />
                Google Maps{a.length > 1 ? ` ${i + 1}/${a.length}` : ""}
              </a>
            ))}
            <button type="button" className={ghost} onClick={() => download(`${trip.name}.gpx`, toGpx(trip.name, path), "application/gpx+xml")}>
              <Download size={16} aria-hidden="true" />
              GPX
            </button>
            <button
              type="button"
              className={ghost}
              onClick={() => navigator.clipboard?.writeText(text).then(() => setMsg("Itinerary copied."), () => setMsg("Copy blocked by the browser."))}
            >
              <Copy size={16} aria-hidden="true" />
              Copy itinerary
            </button>
          </div>
        </>
      ) : (
        <p role="status" className="text-sm text-slate-700">
          Add at least two waypoints to see stops.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={ghost}
          disabled={!chosen.length}
          onClick={() => {
            onMarkVisited(trip.stops);
            onSave({ ...trip, done: true });
            setMsg(`${trip.stops.length} stops marked visited.`);
          }}
        >
          Trip done: mark stops visited
        </button>
        <button type="button" className={ghost} onClick={onDuplicate}>
          Duplicate
        </button>
        <button type="button" className={ghost} onClick={() => confirm(`Delete "${trip.name}"?`) && onDelete()}>
          Delete
        </button>
      </div>
      <p className="text-xs text-slate-600">Straight-line corridor, not road distance. Check the route before you set off.</p>
    </div>
  );
}
