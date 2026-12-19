import { MapPinned } from "lucide-react";
import { useState } from "react";
import type { LatLng } from "../lib/geo.ts";
import type { Place } from "../lib/places.ts";
import type { PlacesData } from "../lib/state.ts";
import { bestStops, stopsAlong } from "../lib/trip.ts";
import { card, field, primary } from "./ui.ts";

interface Props {
  towns: Place[];
  candidates: Place[];
  visited: PlacesData["visited"];
  onShow: (route: [LatLng, LatLng]) => void;
  /** starting towns, e.g. from a #/trip?from=&to= link */
  initialFrom?: string;
  initialTo?: string;
}

export function Trip({ towns, candidates, visited, onShow, initialFrom, initialTo }: Props) {
  const [from, setFrom] = useState(initialFrom ?? "London");
  const [to, setTo] = useState(initialTo ?? "Chester");
  const [corridor, setCorridor] = useState(15);
  const [max, setMax] = useState(8);
  const [showVisited, setShowVisited] = useState(false);

  const a = towns.find((t) => t.name.toLowerCase() === from.trim().toLowerCase());
  const b = towns.find((t) => t.name.toLowerCase() === to.trim().toLowerCase());
  const pool = candidates.filter((p) => p.pack !== "town" && (showVisited || !visited[p.id]));
  const stops = a && b ? bestStops(stopsAlong(a, b, pool, corridor), max) : [];

  return (
    <div className="flex flex-col gap-4">
      <datalist id="trip-towns">
        {towns.map((t) => (
          <option key={t.id} value={t.name} />
        ))}
      </datalist>
      <section aria-labelledby="trip-h" className={`${card} flex flex-col gap-3`}>
        <h2 id="trip-h" className="font-semibold text-slate-900">
          Road trip stops
        </h2>
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
          From
          <input
            className={field}
            list="trip-towns"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
          To
          <input
            className={field}
            list="trip-towns"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
          Max detour from the route: {corridor} km
          <input
            type="range"
            min={3}
            max={50}
            value={corridor}
            onChange={(e) => setCorridor(Number(e.target.value))}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
          Stops: {max}
          <input
            type="range"
            min={1}
            max={20}
            value={max}
            onChange={(e) => setMax(Number(e.target.value))}
          />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-800">
          <input
            type="checkbox"
            className="size-5"
            checked={showVisited}
            onChange={(e) => setShowVisited(e.target.checked)}
          />
          Include places I have visited
        </label>
        {a && b && (
          <button type="button" className={primary} onClick={() => onShow([a, b])}>
            <MapPinned size={16} aria-hidden="true" />
            Show route on map
          </button>
        )}
        {(!a || !b) && (
          <p role="status" className="text-sm text-slate-700">
            Pick towns or cities from the suggestions.
          </p>
        )}
      </section>

      {a && b && (
        <ol className="flex flex-col gap-1.5" aria-label="Suggested stops in order">
          {stops.map((s, i) => (
            <li key={s.place.id} className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <p className="text-sm font-semibold text-slate-900">
                {i + 1}. {s.place.name}
              </p>
              <p className="text-xs text-slate-600">
                about {Math.round(s.alongKm)} km from {a.name}, {Math.round(s.offKm)} km off the
                line
              </p>
            </li>
          ))}
          {stops.length === 0 && (
            <li className="text-sm text-slate-700">
              No places in that corridor. Widen the detour.
            </li>
          )}
        </ol>
      )}
      <p className="text-xs text-slate-600">
        Straight-line corridor, not road distance. Check the route before you set off.
      </p>
    </div>
  );
}
