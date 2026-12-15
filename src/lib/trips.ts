import type { Place } from "./places.ts";
import type { PlacesData, Visit } from "./state.ts";

/**
 * Places visited on the same day as `placeId` (a "trip"), not including the place itself.
 * A visit without a date cannot be grouped, so it has no trip.
 */
export function sameTrip(visited: PlacesData["visited"], placeId: string, places: Place[]): Place[] {
  const date = visited[placeId]?.date;
  if (!date) return [];
  return places
    .filter((p) => p.id !== placeId && visited[p.id]?.date === date)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function describeVisit(v: Visit | undefined): string {
  if (!v) return "";
  const how: Record<Visit["via"], string> = {
    manual: "added by you",
    timeline: "from your Timeline file",
    photo: "from a photo",
    checkin: "checked in",
    shared: "from visits.json",
  };
  return `Visited${v.date ? ` ${v.date}` : ""} (${how[v.via]})`;
}
