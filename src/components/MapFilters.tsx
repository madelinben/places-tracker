import { Filter } from "lucide-react";
import { useState } from "react";
import { PACKS, type PackId } from "../lib/places.ts";

export type Status = "all" | "done" | "todo";

const STATUSES: readonly [Status, string][] = [
  ["all", "All"],
  ["done", "Done"],
  ["todo", "To do"],
];

interface Props {
  enabled: Set<PackId>;
  /** places in each pack, and how many are ticked */
  counts: Record<PackId, { total: number; done: number }>;
  status: Status;
  onToggle: (id: PackId) => void;
  onAll: (on: boolean) => void;
  onStatus: (s: Status) => void;
}

/** Overlay on the map: switch each kind of pin on or off, and show only done or to-do ones. */
export function MapFilters({ enabled, counts, status, onToggle, onAll, onStatus }: Props) {
  const [open, setOpen] = useState(false);
  const hidden = PACKS.length - enabled.size + (status === "all" ? 0 : 1);
  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="map-filters"
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm font-bold shadow ring-1 ring-slate-300 focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        <Filter size={16} aria-hidden="true" />
        Filters
        {hidden > 0 && (
          <span className="rounded-full bg-slate-900 px-2 text-xs text-white">{hidden}</span>
        )}
      </button>
      {open && (
        <section
          id="map-filters"
          aria-label="Map filters"
          className="max-h-[55vh] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-white p-3 shadow-xl ring-1 ring-slate-300"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">Pins to show</h2>
            <span className="flex gap-1">
              <button
                type="button"
                onClick={() => onAll(true)}
                className="min-h-11 rounded-lg px-2 text-xs font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                All on
              </button>
              <button
                type="button"
                onClick={() => onAll(false)}
                className="min-h-11 rounded-lg px-2 text-xs font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                All off
              </button>
            </span>
          </div>
          <ul className="flex flex-col gap-1">
            {PACKS.map((p) => {
              const c = counts[p.id] ?? { total: 0, done: 0 };
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={enabled.has(p.id)}
                    onClick={() => onToggle(p.id)}
                    className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left text-sm font-semibold ring-1 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                      enabled.has(p.id)
                        ? "bg-slate-50 text-slate-900 ring-slate-300"
                        : "bg-white text-slate-500 ring-slate-200"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-4 shrink-0 rounded-full ring-2 ring-white"
                      style={{
                        background: enabled.has(p.id) ? p.colour : "#e2e8f0",
                        outline: `2px solid ${p.colour}`,
                      }}
                    />
                    <span className="min-w-0 flex-1 truncate">{p.label}</span>
                    <span className="shrink-0 text-xs font-bold">
                      {c.done}/{c.total}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <fieldset className="mt-3 flex gap-1">
            <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-600">
              Show
            </legend>
            {STATUSES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={status === id}
                onClick={() => onStatus(id)}
                className={`min-h-11 flex-1 rounded-xl text-sm font-semibold ring-1 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  status === id
                    ? "bg-slate-900 text-white ring-slate-900"
                    : "bg-white text-slate-800 ring-slate-300"
                }`}
              >
                {label}
              </button>
            ))}
          </fieldset>
        </section>
      )}
    </div>
  );
}
