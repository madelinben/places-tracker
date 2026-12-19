import { Check, Circle, LocateFixed, MapPin, X } from "lucide-react";
import { useState } from "react";
import { haversineKm, type LatLng } from "../lib/geo.ts";
import { isList, PACKS, type PackId, type Place } from "../lib/places.ts";
import { type PlacesData, progress } from "../lib/state.ts";
import { card, field, ghost } from "./ui.ts";

interface Props {
  packs: Record<PackId, Place[]>;
  visited: PlacesData["visited"];
  from?: LatLng;
  onToggleVisit: (place: Place) => void;
  onLocate: () => void;
  /** open a place on the map */
  onShow: (place: Place) => void;
  /** open a set list (kind "list") as covers to tick off */
  onOpenList: (id: PackId) => void;
  /** starting search, e.g. from a #/places?q= link */
  initialQuery?: string;
}

const PAGE = 60;
type Scope = PackId | "all";
type Show = "all" | "todo" | "done";

const SHOW: [Show, string][] = [
  ["all", "All"],
  ["todo", "To do"],
  ["done", "Visited"],
];

const chip = (on: boolean) =>
  `flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold ring-1 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
    on ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-800 ring-slate-300 hover:bg-slate-50"
  }`;

const when = (date: string) => {
  const d = new Date(date);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

export function Places({
  packs,
  visited,
  from,
  onToggleVisit,
  onLocate,
  onShow,
  onOpenList,
  initialQuery = "",
}: Props) {
  const [q, setQ] = useState(initialQuery);
  const [scope, setScope] = useState<Scope>("all");
  const [show, setShow] = useState<Show>("all");
  const [shown, setShown] = useState(PAGE);

  const reset = () => setShown(PAGE);
  const current = PACKS.find((p) => p.id === scope);
  const needle = q.trim().toLowerCase();
  const rows = PACKS.filter((p) => scope === "all" || p.id === scope)
    .flatMap((p) => packs[p.id] ?? [])
    .filter((p) => show === "all" || (show === "done") === !!visited[p.id])
    .filter((p) => `${p.name} ${p.detail ?? ""}`.toLowerCase().includes(needle))
    .map((place) => ({ place, km: from ? haversineKm(from, place) : 0 }))
    .sort((a, b) => (from ? a.km - b.km : a.place.name.localeCompare(b.place.name)));

  const scoped = PACKS.filter((p) => scope === "all" || p.id === scope).flatMap((p) => packs[p.id] ?? []);
  const total = { total: scoped.length, done: scoped.filter((p) => visited[p.id]).length };
  const pct = total.total ? Math.round((total.done / total.total) * 100) : 0;
  const unit = current?.kind === "list" ? "completed" : "visited";

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Organisation" className="flex flex-col gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">Organisation</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={scope === "all"}
            onClick={() => {
              setScope("all");
              reset();
            }}
            className={chip(scope === "all")}
          >
            Everything
          </button>
          {PACKS.filter((p) => p.kind === "place").map((pack) => {
            const { done, total: n } = progress(pack.id, packs[pack.id] ?? [], visited);
            return (
              <button
                key={pack.id}
                type="button"
                aria-pressed={scope === pack.id}
                onClick={() => {
                  setScope(pack.id);
                  reset();
                }}
                className={chip(scope === pack.id)}
              >
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ background: pack.colour }}
                />
                {pack.label}
                <span className={scope === pack.id ? "text-slate-200" : "text-slate-600"}>
                  {done}/{n}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Lists" className="flex flex-col gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">Lists</h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PACKS.filter((p) => p.kind === "list").map((pack) => {
            const { done, total: n } = progress(pack.id, packs[pack.id] ?? [], visited);
            const w = n ? Math.round((done / n) * 100) : 0;
            return (
              <li key={pack.id}>
                <button
                  type="button"
                  onClick={() => onOpenList(pack.id)}
                  className={`${card} w-full text-left focus-visible:outline-2 focus-visible:outline-emerald-700`}
                >
                  <span className="flex items-baseline justify-between text-sm font-bold text-slate-900">
                    {pack.label}
                    <span>
                      {done}/{n}
                    </span>
                  </span>
                  <span
                    role="progressbar"
                    aria-label={`${pack.label} progress`}
                    aria-valuenow={w}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-200"
                  >
                    <span className="block h-full" style={{ width: `${w}%`, background: pack.colour }} />
                  </span>
                  <span className="mt-2 block text-xs font-semibold text-slate-600">
                    Open the list to see the covers and tick them off
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-label="Find and manage" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">{current?.label ?? "Everything"}</h2>
          <p className="text-sm font-semibold text-slate-700" data-testid="scope-progress">
            {total.done} of {total.total} {unit} · {pct}%
          </p>
        </div>
        <span className="block h-2 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
          <span
            className="block h-full"
            style={{ width: `${pct}%`, background: current?.colour ?? "#334155" }}
          />
        </span>

        <div className="relative">
          <input
            type="search"
            aria-label="Search places"
            placeholder={`Search ${current?.label ?? "all places"}`}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              reset();
            }}
            className={`${field} w-full pr-11`}
          />
          {q && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQ("");
                reset();
              }}
              className="absolute right-0 top-0 flex size-11 items-center justify-center rounded-xl text-slate-600 focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Show" className="flex gap-1 rounded-xl bg-slate-200 p-1">
            {SHOW.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={show === id}
                onClick={() => {
                  setShow(id);
                  reset();
                }}
                className={`min-h-9 rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  show === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-700"
                }`}
              >
                {id === "done" ? unit[0].toUpperCase() + unit.slice(1) : label}
              </button>
            ))}
          </div>
          <button type="button" onClick={onLocate} className={`${ghost} ml-auto`}>
            <LocateFixed size={16} aria-hidden="true" />
            Where next?
          </button>
        </div>
        <p className="text-sm text-slate-700">
          {from ? "Nearest first, from your location." : "A to Z. Tap Where next? to sort by distance."}{" "}
          {rows.length} {rows.length === 1 ? "place" : "places"}.
        </p>

        <ul className="flex flex-col gap-1.5">
          {rows.slice(0, shown).map(({ place, km }) => {
            const v = visited[place.id];
            const done = !!v;
            const doneWord = isList(place) ? "completed" : "visited";
            const pack = PACKS.find((p) => p.id === place.pack);
            const date = v ? when(v.date) : "";
            return (
              <li
                key={place.id}
                className={`flex items-center gap-1 rounded-xl p-1 pr-2 ring-1 ${done ? "bg-emerald-50 ring-emerald-200" : "bg-white ring-slate-200"}`}
              >
                <button
                  type="button"
                  aria-pressed={done}
                  aria-label={`${place.name}: ${done ? doneWord : `not ${doneWord}`}`}
                  onClick={() => onToggleVisit(place)}
                  className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-left focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  <span className="shrink-0" style={{ color: pack?.colour }}>
                    {done ? <Check size={22} aria-hidden="true" /> : <Circle size={22} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">{place.name}</span>
                    <span className="block truncate text-xs text-slate-600">
                      {scope === "all" && `${pack?.label}`}
                      {scope === "all" && place.detail && " · "}
                      {place.detail}
                      {done && date && `${scope === "all" || place.detail ? " · " : ""}${doneWord[0].toUpperCase()}${doneWord.slice(1)} ${date}`}
                    </span>
                  </span>
                  {from && (
                    <span className="shrink-0 text-xs font-semibold text-slate-700">{Math.round(km)} km</span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`Show ${place.name} on the map`}
                  onClick={() => onShow(place)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  <MapPin size={18} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        {rows.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-sm text-slate-700 ring-1 ring-slate-200">
            {scoped.length === 0
              ? "Loading places…"
              : "No places match. Try a different spelling, or show All."}
          </p>
        )}
        {rows.length > shown && (
          <button type="button" className={ghost} onClick={() => setShown(shown + PAGE)}>
            Show more ({rows.length - shown} left)
          </button>
        )}
      </section>
    </div>
  );
}
