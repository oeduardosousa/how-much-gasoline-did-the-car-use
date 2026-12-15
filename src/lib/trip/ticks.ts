import type { LatLng } from "@/lib/maps/route";

/** Round litre steps a driver would read off a road marker. */
const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000] as const;
/** Fewer than this many marks says little about how the litres run out along the road. */
const MIN_TICKS = 3;

/** Marks at step, 2×step, … strictly below the likely litres. */
function countBelow(likely: number, step: number): number {
  return Math.ceil(likely / step) - 1;
}

/**
 * The largest round step that still leaves at least three marks along the trip,
 * or step 1 for short trips. Null when the trip uses one litre or less.
 */
export function tickStep(likely: number): number | null {
  if (!Number.isFinite(likely) || likely <= 1) return null;
  for (let i = STEPS.length - 1; i >= 0; i--) {
    if (countBelow(likely, STEPS[i]) >= MIN_TICKS) return STEPS[i];
  }
  return 1;
}

/** Each mark: the litres used so far and how far along the trip it sits (0 to 1). */
export function litreTicks(likely: number): { litres: number; at: number }[] {
  const step = tickStep(likely);
  if (step === null) return [];
  return Array.from({ length: countBelow(likely, step) }, (_, i) => {
    const litres = step * (i + 1);
    return { litres, at: litres / likely };
  });
}

const EARTH_KM = 6371.0088;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The point a fraction of the way along a path, measured by distance, with the
 * segment it lies on (for the direction of the road there).
 */
export function pointAlong(path: LatLng[], fraction: number): { at: LatLng; from: LatLng; to: LatLng } | null {
  if (path.length === 0) return null;
  if (path.length === 1) return { at: path[0], from: path[0], to: path[0] };
  const lengths = path.slice(1).map((p, i) => haversineKm(path[i], p));
  const total = lengths.reduce((a, b) => a + b, 0);
  const f = Math.min(1, Math.max(0, fraction));
  let left = total * f;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] === 0 ? 0 : Math.min(1, left / lengths[i]);
      const from = path[i];
      const to = path[i + 1];
      return { at: { lat: from.lat + (to.lat - from.lat) * t, lng: from.lng + (to.lng - from.lng) * t }, from, to };
    }
    left -= lengths[i];
  }
  return null;
}
