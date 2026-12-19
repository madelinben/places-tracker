import { Check, ExternalLink, Navigation, Share2, X } from "lucide-react";
import { useState } from "react";
import { isList, PACKS, type Place } from "../lib/places.ts";
import type { Visit } from "../lib/state.ts";
import { Cover } from "./Cover.tsx";
import { ghost, primary } from "./ui.ts";

interface Props {
  place: Place;
  visit?: Visit;
  onToggle: () => void;
  onClose: () => void;
  /** link that opens this place; shows a Share button when set */
  shareUrl?: string;
}

export function PlaceSheet({ place, visit, onToggle, onClose, shareUrl }: Props) {
  const [shared, setShared] = useState("");
  const pack = PACKS.find((p) => p.id === place.pack);
  const done = isList(place) ? "Completed" : "Visited";
  return (
    <section
      aria-label={place.name}
      className="absolute inset-x-0 bottom-0 z-10 rounded-t-3xl bg-white p-4 shadow-2xl ring-1 ring-slate-200"
    >
      <div className="flex items-start justify-between gap-3">
        {place.image && (
          <Cover
            image={place.image}
            label={place.name}
            width={160}
            className="h-24 w-[4.5rem] shrink-0 rounded-lg"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide" style={{ color: pack?.colour }}>
            {pack?.label}
          </p>
          <h2 className="text-lg font-extrabold text-slate-900">{place.name}</h2>
          {place.detail && <p className="text-sm text-slate-700">{place.detail}</p>}
          {visit && (
            <p className="text-sm text-emerald-800">
              {done}{visit.date ? ` ${visit.date}` : ""} ({visit.via})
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
          {visit ? `${done} (tap to undo)` : `Mark ${done.toLowerCase()}`}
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
        {shareUrl && (
          <button
            type="button"
            className={ghost}
            onClick={async () => {
              try {
                if (navigator.share) await navigator.share({ title: place.name, url: shareUrl });
                else {
                  await navigator.clipboard.writeText(shareUrl);
                  setShared("Link copied.");
                }
              } catch {
                // share sheet closed, or clipboard blocked: nothing to undo
              }
            }}
          >
            <Share2 size={16} aria-hidden="true" />
            Share
          </button>
        )}
      </div>
      <p role="status" className="mt-2 text-sm text-slate-700 empty:hidden">
        {shared}
      </p>
    </section>
  );
}
