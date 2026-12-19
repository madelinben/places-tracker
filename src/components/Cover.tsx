import { useState } from "react";
import { coverUrl } from "../lib/places.ts";

interface Props {
  image: string;
  /** what the cover belongs to, e.g. "Chester: The Missing 9th Legion" */
  label: string;
  width?: number;
  className?: string;
}

/**
 * A cover linked from the shop's image host (nothing is stored here). If it cannot load, for
 * example offline, a plain tile stands in so the layout does not jump.
 */
export function Cover({ image, label, width = 320, className = "" }: Props) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <span
        data-testid="cover-fallback"
        className={`flex items-center justify-center bg-teal-50 p-2 text-center text-xs font-semibold text-teal-900 ${className}`}
      >
        Cover unavailable
      </span>
    );
  return (
    <img
      src={coverUrl(image, width)}
      alt={`Cover of ${label}`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`bg-slate-100 object-contain ${className}`}
    />
  );
}
