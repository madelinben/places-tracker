export interface LatLng {
  lat: number;
  lng: number;
}

const R_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(h));
}

export interface Bounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/** Box around points, padded by km. Cheap prefilter before any haversine. */
export function boundsAround(points: LatLng[], padKm: number): Bounds {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const padLat = padKm / 111;
  const padLng = padKm / (111 * Math.cos(rad((minLat + maxLat) / 2)));
  return {
    minLat: minLat - padLat,
    maxLat: maxLat + padLat,
    minLng: Math.min(...lngs) - padLng,
    maxLng: Math.max(...lngs) + padLng,
  };
}

export function inBounds(p: LatLng, b: Bounds): boolean {
  return p.lat >= b.minLat && p.lat <= b.maxLat && p.lng >= b.minLng && p.lng <= b.maxLng;
}

/** Flat-earth projection to km, accurate enough for UK-scale segments. */
function toKm(p: LatLng, origin: LatLng) {
  return {
    x: (p.lng - origin.lng) * 111 * Math.cos(rad(origin.lat)),
    y: (p.lat - origin.lat) * 111,
  };
}

/** Distance from p to segment a-b, and how far along a-b (0..1) the closest point sits. */
export function toSegment(p: LatLng, a: LatLng, b: LatLng): { km: number; t: number } {
  const pb = toKm(b, a);
  const pp = toKm(p, a);
  const len2 = pb.x ** 2 + pb.y ** 2;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (pp.x * pb.x + pp.y * pb.y) / len2));
  return { km: Math.hypot(pp.x - t * pb.x, pp.y - t * pb.y), t };
}

/** Spatial hash so matching 100k points against 5k places stays fast. */
export function gridKey(p: LatLng, cell = 0.01): string {
  return `${Math.floor(p.lat / cell)}:${Math.floor(p.lng / cell)}`;
}

export function nearest<T extends LatLng>(
  from: LatLng,
  items: T[]
): { item: T; km: number } | undefined {
  let best: { item: T; km: number } | undefined;
  for (const item of items) {
    const km = haversineKm(from, item);
    if (!best || km < best.km) best = { item, km };
  }
  return best;
}
