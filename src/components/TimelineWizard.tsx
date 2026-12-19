import { ExternalLink, FileUp } from "lucide-react";
import { useEffect, useState } from "react";
import type { Place } from "../lib/places.ts";
import { type ImportSummary, newestDate, type Visit } from "../lib/state.ts";
import { matchStops, parseTimeline } from "../lib/timeline.ts";
import { card, ghost, primary } from "./ui.ts";

type Platform = "android" | "ios" | "computer";

/**
 * Google has no API or link to the export screen itself, so these open the Maps app as close to
 * Timeline as each phone allows. Android: an intent for the Maps app with the Timeline URL, falling
 * back to the web page. iPhone: the Maps app's own URL scheme (does nothing if Maps is not installed).
 */
export const MAPS_LINK: Record<Exclude<Platform, "computer">, { href: string; label: string }> = {
  android: {
    href: "intent://www.google.com/maps/timeline#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url=https%3A%2F%2Fwww.google.com%2Fmaps%2Ftimeline;end",
    label: "Open Timeline in Google Maps",
  },
  ios: { href: "comgooglemaps://", label: "Open Google Maps" },
};

const STEPS: Record<Platform, string[]> = {
  android: [
    "Tap Open Timeline in Google Maps below.",
    "Export lives in your phone's settings: Settings, Location, Location services, Timeline, then Export Timeline data. (Some phones also show it in Timeline's menu.)",
    "Save the file. Keep the name Timeline.json and put it in Downloads.",
    "Come back to this page and tap Choose Timeline.json.",
  ],
  ios: [
    "Tap Open Google Maps below.",
    "Tap your profile picture, then Settings, then Personal content, then Export Timeline data.",
    "Tap Save to Files and keep the name Timeline.json.",
    "Come back to this page and tap Choose Timeline.json.",
  ],
  computer: [
    "Timeline lives on your phone, not in Google Maps on a computer. Open this page on your phone and follow the Android or iPhone steps.",
    "Or export on your phone, send Timeline.json to this computer, and choose it here.",
  ],
};

const LABEL: Record<Platform, string> = { android: "Android", ios: "iPhone", computer: "Computer" };

interface Props {
  places: Place[];
  onFound: (found: Map<string, Visit>, summary: ImportSummary) => void;
}

export function TimelineWizard({ places, onFound }: Props) {
  const [platform, setPlatform] = useState<Platform>("android");
  const [status, setStatus] = useState("");

  // Detect once after mount so server and client markup match.
  useEffect(() => {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua)) setPlatform("ios");
    else if (!/Android/.test(ua) && !navigator.maxTouchPoints) setPlatform("computer");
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
      onFound(matchStops(stops, places, "timeline"), {
        via: "timeline",
        stops: stops.length,
        upTo: newestDate(stops),
      });
      setStatus(`Checked ${stops.length} stops.`);
    } catch {
      setStatus("Could not read that file. Pick Timeline.json.");
    }
  }

  const link = platform === "computer" ? undefined : MAPS_LINK[platform];

  return (
    <section aria-labelledby="tl-h" className={`${card} flex flex-col gap-3`}>
      <h2 id="tl-h" className="font-semibold text-slate-900">
        Import Google Maps visits
      </h2>
      <p className="text-sm text-slate-700">
        Your file never leaves this device. We only read places you stopped at, not your routes.
      </p>
      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="sr-only">Device</legend>
        {(["android", "ios", "computer"] as const).map((p) => (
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
            {LABEL[p]}
          </button>
        ))}
      </fieldset>
      <ol aria-label="Export steps" className="list-decimal space-y-1 pl-5 text-sm text-slate-800">
        {STEPS[platform].map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        {link && (
          <a className={ghost} href={link.href}>
            <ExternalLink size={16} aria-hidden="true" />
            {link.label}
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
