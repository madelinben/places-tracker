import { RefreshCw } from "lucide-react";
import { daysSince, type ImportRecord, UPDATE_AFTER_DAYS } from "../lib/state.ts";
import { card } from "./ui.ts";

const SOURCE: Record<ImportRecord["via"], string> = {
  timeline: "Google Maps Timeline",
  photo: "photos",
  manual: "by hand",
  checkin: "check-in",
};

/** How up to date the import is, and how to bring it up to date. */
export function UpdateGuide({ last }: { last?: ImportRecord }) {
  const days = last ? daysSince(last.at) : 0;
  return (
    <section aria-labelledby="upd-h" className={`${card} flex flex-col gap-2`}>
      <h2 id="upd-h" className="flex items-center gap-2 font-semibold text-slate-900">
        <RefreshCw size={16} aria-hidden="true" />
        Keeping it up to date
      </h2>
      {last ? (
        <p className="text-sm text-slate-800" data-testid="last-import">
          Last import {days === 0 ? "today" : `${days} day${days === 1 ? "" : "s"} ago`} from{" "}
          {SOURCE[last.via]}: {last.stops} stops, {last.added} new place
          {last.added === 1 ? "" : "s"}.
          {last.upTo && ` Covers visits up to ${last.upTo}.`}
          {days >= UPDATE_AFTER_DAYS && " Time for a fresh export."}
        </p>
      ) : (
        <p className="text-sm text-slate-800">No imports yet. Start with the steps above.</p>
      )}
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
        <li>
          Every month or so (or after a day out), export Timeline again on your phone. Each export
          has your whole history, so there is nothing to trim.
        </li>
        <li>Import the whole file here. Places you have already ticked are skipped.</li>
        <li>Dates you set by hand are kept, and an import never unticks anything.</li>
        <li>
          Using another phone or computer? Download a backup below and restore it there, then
          import as usual.
        </li>
      </ol>
    </section>
  );
}
