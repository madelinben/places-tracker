import { ArrowLeft, Check, Circle, MapPin } from "lucide-react";
import { useState } from "react";
import { type PackId, type Place, splitName } from "../lib/places.ts";
import type { PlacesData } from "../lib/state.ts";
import { Cover } from "./Cover.tsx";
import { card, field, ghost } from "./ui.ts";

interface Props {
  label: string;
  colour: string;
  packId: PackId;
  places: Place[];
  visited: PlacesData["visited"];
  /** whether this list's pins are on the map */
  onMap: boolean;
  onToggleOnMap: () => void;
  onToggleVisit: (place: Place) => void;
  onShow: (place: Place) => void;
  onBack: () => void;
}

const FILTERS = [
  ["all", "All"],
  ["todo", "To do"],
  ["done", "Done"],
] as const;
type Filter = (typeof FILTERS)[number][0];

/** A set list shown as covers to tick off. Each completed item gets its own pin on the map. */
export function GuideList({
  label,
  colour,
  packId,
  places,
  visited,
  onMap,
  onToggleOnMap,
  onToggleVisit,
  onShow,
  onBack,
}: Props) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const done = places.filter((p) => visited[p.id]).length;
  const pct = places.length ? Math.round((done / places.length) * 100) : 0;
  const needle = q.trim().toLowerCase();
  const rows = places
    .filter((p) => (filter === "all" ? true : filter === "done" ? !!visited[p.id] : !visited[p.id]))
    .filter((p) => `${p.name} ${p.detail ?? ""}`.toLowerCase().includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section aria-label={`${label} list`} data-pack={packId} className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} className={`${ghost} px-3`}>
          <ArrowLeft size={16} aria-hidden="true" />
          All lists
        </button>
        <label className="ml-auto flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-800">
          <input type="checkbox" className="size-5" checked={onMap} onChange={onToggleOnMap} />
          Show on map
        </label>
      </div>

      <div className={card}>
        <h2 className="flex items-baseline justify-between text-lg font-extrabold text-slate-900">
          {label}
          <span className="text-sm font-bold" data-testid="guide-count">
            {done} of {places.length} completed
          </span>
        </h2>
        <span
          role="progressbar"
          aria-label={`${label} progress`}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-200"
        >
          <span className="block h-full" style={{ width: `${pct}%`, background: colour }} />
        </span>
        <p className="mt-2 text-sm text-slate-700">
          Tap a guide when you have finished the walk. It then shows as a ticked pin on the map,
          where the walk starts.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Search guides"
          placeholder="Search guides"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={`${field} min-w-0 flex-1`}
        />
        <fieldset className="flex gap-1">
          <legend className="sr-only">Show</legend>
          {FILTERS.map(([id, text]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={`min-h-11 rounded-xl px-3 text-sm font-semibold ring-1 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                filter === id
                  ? "bg-slate-900 text-white ring-slate-900"
                  : "bg-white text-slate-800 ring-slate-300"
              }`}
            >
              {text}
            </button>
          ))}
        </fieldset>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {rows.map((place) => {
          const visit = visited[place.id];
          const isDone = !!visit;
          const { city, title } = splitName(place.name);
          return (
            <li
              key={place.id}
              className={`flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ${
                isDone ? "ring-2 ring-emerald-700" : "ring-slate-200"
              }`}
            >
              <div className="relative aspect-[3/4] w-full">
                {place.image ? (
                  <Cover
                    image={place.image}
                    label={place.name}
                    className="absolute inset-0 size-full"
                  />
                ) : (
                  <span className="absolute inset-0 bg-slate-100" />
                )}
                {isDone && (
                  <span
                    aria-hidden="true"
                    className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-emerald-700 text-white shadow"
                  >
                    <Check size={18} />
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-0.5 p-2">
                <p className="text-sm font-extrabold text-slate-900">{city}</p>
                {title && <p className="text-xs font-semibold text-slate-800">{title}</p>}
                {place.detail && <p className="text-xs text-slate-600">{place.detail}</p>}
                {isDone && visit.date && (
                  <p className="text-xs font-semibold text-emerald-800">Completed {visit.date}</p>
                )}
              </div>
              <div className="flex gap-1 p-2 pt-0">
                <button
                  type="button"
                  aria-pressed={isDone}
                  aria-label={`${place.name}: ${isDone ? "completed" : "not completed"}`}
                  onClick={() => onToggleVisit(place)}
                  className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                    isDone
                      ? "bg-emerald-700 text-white"
                      : "bg-white text-slate-900 ring-1 ring-slate-300"
                  }`}
                >
                  {isDone ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    <Circle size={16} aria-hidden="true" />
                  )}
                  {isDone ? "Completed" : "Mark done"}
                </button>
                <button
                  type="button"
                  aria-label={`Show ${place.name} on the map`}
                  onClick={() => onShow(place)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  <MapPin size={18} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {rows.length === 0 && (
        <p className="text-sm text-slate-700">
          {filter === "done" && !needle ? "Nothing completed yet." : "No guides match."}
        </p>
      )}
    </section>
  );
}
