import { Check, ExternalLink, Navigation, Star, X } from "lucide-react";
import { PACKS, type Place } from "../lib/places.ts";
import type { Visit } from "../lib/state.ts";
import { field, ghost, primary } from "./ui.ts";

interface Props {
  place: Place;
  visit?: Visit;
  wanted: boolean;
  onWant: () => void;
  onEdit: (patch: Partial<Visit>) => void;
  onToggle: () => void;
  onClose: () => void;
}

export function PlaceSheet({ place, visit, wanted, onWant, onEdit, onToggle, onClose }: Props) {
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
          {visit && (
            <p className="text-sm text-emerald-800">
              Visited{visit.date ? ` ${visit.date}` : ""} ({visit.via})
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className={`${ghost} w-11 px-0`}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onToggle} aria-pressed={!!visit} className={primary}>
          <Check size={16} aria-hidden="true" />
          {visit ? "Visited (tap to undo)" : "Mark visited"}
        </button>
        {!visit && (
          <button type="button" onClick={onWant} aria-pressed={wanted} className={ghost}>
            <Star size={16} aria-hidden="true" />
            {wanted ? "On wishlist" : "Wishlist"}
          </button>
        )}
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
      {visit && (
        <div className="mt-3 flex gap-2">
          <input
            aria-label="Note"
            placeholder="Note"
            className={`${field} min-w-0 flex-1`}
            value={visit.note ?? ""}
            onChange={(e) => onEdit({ note: e.target.value })}
          />
          <select
            aria-label="Rating"
            className={field}
            value={visit.rating ?? ""}
            onChange={(e) => onEdit({ rating: e.target.value ? Number(e.target.value) : undefined })}
          >
            <option value="">Rating</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {"★".repeat(n)}
              </option>
            ))}
          </select>
        </div>
      )}
    </section>
  );
}
