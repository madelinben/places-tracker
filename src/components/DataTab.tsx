import { useState } from "react";
import type { Detail } from "../lib/mapTheme.ts";
import type { Place } from "../lib/places.ts";
import {
  type ImportSummary,
  mergeVisits,
  type PlacesData,
  parsePlacesData,
  type Visit,
} from "../lib/state.ts";
import type { BeforeExport } from "../lib/storage.ts";
import { DataBackup } from "./DataBackup.tsx";
import { ImportPreview } from "./ImportPreview.tsx";
import { MapThemePicker } from "./MapThemePicker.tsx";
import { PhotoImport } from "./PhotoImport.tsx";
import { TimelineWizard } from "./TimelineWizard.tsx";
import { UpdateGuide } from "./UpdateGuide.tsx";

interface Props {
  data: PlacesData;
  places: Place[];
  onChange: (next: PlacesData) => void;
  beforeExport?: BeforeExport;
}

export function DataTab({ data, places, onChange, beforeExport }: Props) {
  const [pending, setPending] = useState<{ found: Map<string, Visit>; summary: ImportSummary } | null>(
    null
  );
  const found = (f: Map<string, Visit>, summary: ImportSummary) => setPending({ found: f, summary });
  const byId = new Map(places.map((p) => [p.id, p]));

  return (
    <div className="flex flex-col gap-4">
      {pending && (
        <ImportPreview
          label="Import"
          found={pending.found}
          places={byId}
          visited={data.visited}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const added = [...pending.found.keys()].filter((id) => !data.visited[id]).length;
            onChange({
              ...data,
              visited: mergeVisits(data.visited, pending.found),
              lastImport: { ...pending.summary, added, at: new Date().toISOString().slice(0, 10) },
            });
            setPending(null);
          }}
        />
      )}
      <TimelineWizard places={places} onFound={found} />
      <PhotoImport places={places} onFound={found} />
      <UpdateGuide last={data.lastImport} />
      <MapThemePicker
        theme={data.theme}
        detail={data.detail as Detail}
        onTheme={(theme) => onChange({ ...data, theme })}
        onDetail={(detail) => onChange({ ...data, detail })}
      />
      <DataBackup
        filename="places-tracker.json"
        data={data}
        parse={parsePlacesData}
        onRestore={onChange}
        beforeExport={beforeExport}
      />
    </div>
  );
}
