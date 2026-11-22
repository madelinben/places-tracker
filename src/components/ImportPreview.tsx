import { PACKS, type Place } from "../lib/places.ts";
import type { PlacesData, Visit } from "../lib/state.ts";
import { card, ghost, primary } from "./ui.ts";

interface Props {
  label: string;
  found: Map<string, Visit>;
  places: Map<string, Place>;
  visited: PlacesData["visited"];
  onConfirm: () => void;
  onCancel: () => void;
}

/** Shows what an import would add before anything is saved. */
export function ImportPreview({ label, found, places, visited, onConfirm, onCancel }: Props) {
  const fresh = [...found.keys()].filter((id) => !visited[id]);
  return (
    <section
      aria-labelledby="preview-h"
      className={`${card} flex flex-col gap-3 ring-2 ring-emerald-700`}
    >
      <h2 id="preview-h" className="font-semibold text-slate-900">
        {label}: {fresh.length} new places found
      </h2>
      <ul className="text-sm text-slate-700">
        {PACKS.map((p) => {
          const n = fresh.filter((id) => places.get(id)?.pack === p.id).length;
          return n ? (
            <li key={p.id}>
              {p.label}: {n}
            </li>
          ) : null;
        })}
        {fresh.length === 0 && <li>Nothing new. Already ticked, or no stops matched a place.</li>}
      </ul>
      <div className="flex gap-2">
        <button type="button" className={primary} onClick={onConfirm} disabled={fresh.length === 0}>
          Add them
        </button>
        <button type="button" className={ghost} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}
