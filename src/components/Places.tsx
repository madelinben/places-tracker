import { Check, Circle, LocateFixed } from "lucide-react";
import { useState } from "react";
import { haversineKm, type LatLng, nearest } from "../lib/geo.ts";
import { PACKS, type PackId, type Place } from "../lib/places.ts";
import { type PlacesData, progress } from "../lib/state.ts";
import { card, field, ghost } from "./ui.ts";

interface Props {
  packs: Record<PackId, Place[]>;
  enabled: Set<PackId>;
  visited: PlacesData["visited"];
  from?: LatLng;
  memberships: PackId[];
  onToggleMember: (id: PackId) => void;
  onTogglePack: (id: PackId) => void;
  onToggleVisit: (place: Place) => void;
  onLocate: () => void;
}

const PAGE = 60;

export function Places({ packs, enabled, visited, from, memberships, onToggleMember, onTogglePack, onToggleVisit, onLocate }: Props) {
  const [q, setQ] = useState("");
  const [unvisitedOnly, setUnvisitedOnly] = useState(true);
  const [shown, setShown] = useState(PAGE);

  const needle = q.trim().toLowerCase();
  const rows = PACKS.filter((p) => enabled.has(p.id))
    .flatMap((p) => packs[p.id] ?? [])
    .filter((p) => (!unvisitedOnly || !visited[p.id]) && p.name.toLowerCase().includes(needle))
    .map((place) => ({ place, km: from ? haversineKm(from, place) : 0 }))
    .sort((a, b) => (from ? a.km - b.km : a.place.name.localeCompare(b.place.name)));

  const year = String(new Date().getFullYear());
  const thisYear = Object.values(visited).filter((v) => v.date.startsWith(year)).length;
  const total = Object.keys(visited).length;

  // region = nearest big town or city
  const byRegion = new Map<string, number>();
  const all = PACKS.flatMap((p) => packs[p.id] ?? []);
  for (const place of all) {
    if (!visited[place.id] || place.pack === "town") continue;
    const town = nearest(place, packs.town ?? []);
    if (town) byRegion.set(town.item.name, (byRegion.get(town.item.name) ?? 0) + 1);
  }
  const topRegions = [...byRegion].sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold text-slate-800">
        {total} visited in total, {thisYear} in {year}.
        {topRegions.length > 0 && ` Most near: ${topRegions.map(([n, c]) => `${n} (${c})`).join(", ")}.`}
      </p>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PACKS.map((pack) => {
          const { done, total } = progress(pack.id, packs[pack.id] ?? [], visited);
          const pct = total ? Math.round((done / total) * 100) : 0;
          return (
            <li key={pack.id}>
              <button
                type="button"
                aria-pressed={enabled.has(pack.id)}
                onClick={() => onTogglePack(pack.id)}
                className={`${card} w-full text-left focus-visible:outline-2 focus-visible:outline-emerald-700 ${enabled.has(pack.id) ? "" : "opacity-50"}`}
              >
                <span className="flex items-baseline justify-between text-sm font-bold text-slate-900">
                  {pack.label}
                  <span>
                    {done}/{total}
                  </span>
                </span>
                <span
                  role="progressbar"
                  aria-label={`${pack.label} progress`}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-200"
                >
                  <span className="block h-full" style={{ width: `${pct}%`, background: pack.colour }} />
                </span>
              </button>
              <label className="mt-1 flex min-h-8 items-center gap-2 px-1 text-xs font-semibold text-slate-700">
                <input type="checkbox" className="size-4" checked={memberships.includes(pack.id)} onChange={() => onToggleMember(pack.id)} />
                I'm a member (planner prefers these)
              </label>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Search places"
          placeholder="Search places"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShown(PAGE);
          }}
          className={`${field} min-w-0 flex-1`}
        />
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-800">
          <input type="checkbox" className="size-5" checked={unvisitedOnly} onChange={(e) => setUnvisitedOnly(e.target.checked)} />
          Not visited
        </label>
        <button type="button" onClick={onLocate} className={ghost}>
          <LocateFixed size={16} aria-hidden="true" />
          Where next?
        </button>
      </div>
      <p className="text-sm text-slate-700">
        {from ? "Nearest first, from your location." : "A to Z. Tap Where next? to sort by distance."} {rows.length} places.
      </p>

      <ul className="flex flex-col gap-1.5">
        {rows.slice(0, shown).map(({ place, km }) => {
          const done = !!visited[place.id];
          const pack = PACKS.find((p) => p.id === place.pack);
          return (
            <li key={place.id} className="flex items-center gap-3 rounded-xl bg-white p-2 pr-3 ring-1 ring-slate-200">
              <button
                type="button"
                aria-pressed={done}
                aria-label={`${place.name}: ${done ? "visited" : "not visited"}`}
                onClick={() => onToggleVisit(place)}
                className="flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-700"
                style={{ color: pack?.colour }}
              >
                {done ? <Check size={22} aria-hidden="true" /> : <Circle size={22} aria-hidden="true" />}
              </button>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">{place.name}</span>
                <span className="text-xs text-slate-600">{pack?.label}</span>
              </span>
              {from && <span className="shrink-0 text-xs font-semibold text-slate-700">{Math.round(km)} km</span>}
            </li>
          );
        })}
      </ul>
      {rows.length > shown && (
        <button type="button" className={ghost} onClick={() => setShown(shown + PAGE)}>
          Show more
        </button>
      )}
    </div>
  );
}
