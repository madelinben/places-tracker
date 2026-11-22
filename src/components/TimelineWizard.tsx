import { ExternalLink, FileUp } from "lucide-react";
import { useEffect, useState } from "react";
import type { Place } from "../lib/places.ts";
import type { Visit } from "../lib/state.ts";
import { matchStops, parseTimeline } from "../lib/timeline.ts";
import { card, ghost, primary } from "./ui.ts";

type Platform = "android" | "ios";

const STEPS: Record<Platform, string[]> = {
  android: [
    "Tap Open Timeline below. It opens in the Google Maps app. If it does not: Settings, Location, Location services, Timeline.",
    "Tap Export Timeline data and confirm.",
    "Save the file as Timeline.json in Downloads.",
    "Come back here and tap Choose Timeline.json.",
  ],
  ios: [
    "Open Google Maps, tap your profile picture, then Settings, then Personal content.",
    "Tap Export Timeline data and confirm.",
    "Tap Save to Files and keep the name Timeline.json.",
    "Come back here and tap Choose Timeline.json.",
  ],
};

interface Props {
  places: Place[];
  onFound: (found: Map<string, Visit>) => void;
}

export function TimelineWizard({ places, onFound }: Props) {
  const [platform, setPlatform] = useState<Platform>("android");
  const [status, setStatus] = useState("");

  // Detect once after mount so server and client markup match.
  useEffect(() => {
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) setPlatform("ios");
  }, []);

  async function read(file: File | undefined) {
    if (!file) return;
    setStatus("Reading the file on this device...");
    try {
      const stops = parseTimeline(JSON.parse(await file.text()));
      if (!stops) {
        setStatus(
          "This is not a Timeline export. Export from the Google Maps app on your phone, not Takeout."
        );
        return;
      }
      setStatus(`Found ${stops.length} stops. Matching against places...`);
      onFound(matchStops(stops, places, "timeline"));
      setStatus(`Checked ${stops.length} stops.`);
    } catch {
      setStatus("Could not read that file. Pick Timeline.json.");
    }
  }

  return (
    <section aria-labelledby="tl-h" className={`${card} flex flex-col gap-3`}>
      <h2 id="tl-h" className="font-semibold text-slate-900">
        Import Google Maps visits
      </h2>
      <p className="text-sm text-slate-700">
        Your file never leaves this device. We only read places you stopped at, not your routes.
      </p>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Phone type</legend>
        {(["android", "ios"] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={platform === p}
            onClick={() => setPlatform(p)}
            className={`min-h-11 rounded-xl text-sm font-semibold ring-1 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              platform === p
                ? "bg-slate-900 text-white ring-slate-900"
                : "bg-white text-slate-800 ring-slate-300"
            }`}
          >
            {p === "android" ? "Android" : "iPhone"}
          </button>
        ))}
      </fieldset>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-800">
        {STEPS[platform].map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        {platform === "android" && (
          <a
            className={ghost}
            href="https://www.google.com/maps/timeline"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} aria-hidden="true" />
            Open Timeline
          </a>
        )}
        <label className={`${primary} cursor-pointer focus-within:outline-2`}>
          <FileUp size={16} aria-hidden="true" />
          Choose Timeline.json
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <p className="text-xs text-slate-600">
        No Export option? Turn Timeline on in Google Maps first. It only records from the day it is
        on.
      </p>
      <p role="status" className="text-sm text-slate-800 empty:hidden">
        {status}
      </p>
    </section>
  );
}
