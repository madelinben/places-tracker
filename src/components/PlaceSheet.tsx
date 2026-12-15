import { Check, ExternalLink, Navigation, X } from "lucide-react";
import { PACKS, type Place } from "../lib/places.ts";
import type { Visit } from "../lib/state.ts";
import { describeVisit } from "../lib/trips.ts";
import { ghost, primary } from "./ui.ts";

interface Props {
  place: Place;
  visit?: Visit;
  /** Other places visited the same day. */
  trip?: Place[];
  /** The visit comes from visits.json and cannot be undone here. */
  locked?: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export function PlaceSheet({ place, visit, trip = [], locked = false, onToggle, onClose }: Props) {
  const pack = PACKS.find((p) => p.id === place.pack);
  return (
    <section
      aria-label={place.name}
      className="absolute inset-x-0 bottom-0 z-10 rounded-t-3xl bg-white p-4 shadow-2xl ring-1 ring-slate-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide" style={{ color: pack?.colour }}>
            {pack?.label}
          </p>
          <h2 className="text-lg font-extrabold text-slate-900">{place.name}</h2>
          {visit && <p className="text-sm text-emerald-900">{describeVisit(visit)}</p>}
          {trip.length > 0 && (
            <p className="mt-1 text-sm text-slate-700">
              Same trip: {trip.map((t) => t.name).join(", ")}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className={`${ghost} w-11 px-0`}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onToggle} aria-pressed={!!visit} disabled={locked} className={primary}>
          <Check size={16} aria-hidden="true" />
          {locked ? "Visited (set in visits.json)" : visit ? "Visited (tap to undo)" : "Mark visited"}
        </button>
        <a
          className={ghost}
          target="_blank"
          rel="noopener noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
        >
          <Navigation size={16} aria-hidden="true" />
          Directions
        </a>
        {place.url && (
          <a className={ghost} target="_blank" rel="noopener noreferrer" href={place.url}>
            <ExternalLink size={16} aria-hidden="true" />
            Website
          </a>
        )}
      </div>
    </section>
  );
}
