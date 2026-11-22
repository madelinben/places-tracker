import { DETAILS, type Detail, THEMES } from "../lib/mapTheme.ts";
import { card, field } from "./ui.ts";

interface Props {
  theme: string;
  detail: Detail;
  onTheme: (id: string) => void;
  onDetail: (d: Detail) => void;
}

/** Reusable: only needs the THEMES/DETAILS tables from lib/mapTheme. */
export function MapThemePicker({ theme, detail, onTheme, onDetail }: Props) {
  return (
    <section aria-labelledby="map-style-h" className={card}>
      <h2 id="map-style-h" className="font-semibold text-slate-900">
        Map style
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {Object.entries(THEMES).map(([id, t]) => (
          <button
            key={id}
            type="button"
            aria-pressed={theme === id}
            onClick={() => onTheme(id)}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold ring-1 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              theme === id
                ? "bg-slate-900 text-white ring-slate-900"
                : "bg-white text-slate-800 ring-slate-300"
            }`}
          >
            <span className="flex" aria-hidden="true">
              {[t.land, t.water, t.green, t.road].map((c) => (
                <span
                  key={c}
                  className="size-3 first:rounded-l last:rounded-r"
                  style={{ background: c }}
                />
              ))}
            </span>
            {t.label}
          </button>
        ))}
      </div>
      <label className="mt-3 flex flex-col gap-1 text-sm font-semibold text-slate-800">
        Detail
        <select
          className={field}
          value={detail}
          onChange={(e) => onDetail(e.target.value as Detail)}
        >
          {Object.entries(DETAILS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
