import { useState } from "react";
import type { Detail } from "../lib/mapTheme.ts";
import type { Place } from "../lib/places.ts";
import { mergeVisits, type PlacesData, parsePlacesData, type Visit } from "../lib/state.ts";
import type { BeforeExport } from "../lib/storage.ts";
import { DataBackup } from "./DataBackup.tsx";
import { ImportPreview } from "./ImportPreview.tsx";
import { MapThemePicker } from "./MapThemePicker.tsx";
import { PhotoImport } from "./PhotoImport.tsx";
import { TimelineWizard } from "./TimelineWizard.tsx";

interface Props {
  data: PlacesData;
  places: Place[];
  onChange: (next: PlacesData) => void;
  beforeExport?: BeforeExport;
}

export function DataTab({ data, places, onChange, beforeExport }: Props) {
  const [pending, setPending] = useState<Map<string, Visit> | null>(null);
  const byId = new Map(places.map((p) => [p.id, p]));

  return (
    <div className="flex flex-col gap-4">
      {pending && (
        <ImportPreview
          label="Import"
          found={pending}
          places={byId}
          visited={data.visited}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            onChange({ ...data, visited: mergeVisits(data.visited, pending) });
            setPending(null);
          }}
        />
      )}
      <TimelineWizard places={places} onFound={setPending} />
      <PhotoImport places={places} onFound={setPending} />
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
