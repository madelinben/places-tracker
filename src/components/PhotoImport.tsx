import { Images } from "lucide-react";
import { useState } from "react";
import type { Place } from "../lib/places.ts";
import { type ImportSummary, newestDate, type Visit } from "../lib/state.ts";
import { matchStops, type Stop } from "../lib/timeline.ts";
import { card, primary } from "./ui.ts";

interface Props {
  places: Place[];
  onFound: (found: Map<string, Visit>, summary: ImportSummary) => void;
}

/** Reads GPS and date from photo EXIF in the browser. Photos are never uploaded. */
export function PhotoImport({ places, onFound }: Props) {
  const [status, setStatus] = useState("");

  async function read(files: FileList | null) {
    if (!files?.length) return;
    setStatus(`Reading ${files.length} photos on this device...`);
    const { default: exifr } = await import("exifr");
    const stops: Stop[] = [];
    for (const file of files) {
      const meta = await exifr
        .parse(file, ["GPSLatitude", "GPSLongitude", "DateTimeOriginal"])
        .catch(() => null);
      if (meta?.latitude == null || meta?.longitude == null) continue;
      const taken: unknown = meta.DateTimeOriginal;
      stops.push({
        lat: meta.latitude,
        lng: meta.longitude,
        date: taken instanceof Date ? taken.toISOString().slice(0, 10) : "",
      });
    }
    setStatus(`${stops.length} of ${files.length} photos had a location.`);
    onFound(matchStops(stops, places, "photo"), {
      via: "photo",
      stops: stops.length,
      upTo: newestDate(stops),
    });
  }

  return (
    <section aria-labelledby="ph-h" className={`${card} flex flex-col gap-3`}>
      <h2 id="ph-h" className="font-semibold text-slate-900">
        Import from photos
      </h2>
      <p className="text-sm text-slate-700">
        Pick photos from days out. Their location tags show where you were. On iPhone tap Options
        and turn Location on.
      </p>
      <label className={`${primary} cursor-pointer focus-within:outline-2`}>
        <Images size={16} aria-hidden="true" />
        Choose photos
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => {
            read(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <p role="status" className="text-sm text-slate-800 empty:hidden">
        {status}
      </p>
    </section>
  );
}
