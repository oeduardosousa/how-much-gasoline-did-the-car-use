/**
 * Geometry for a sticky panel that rests in the middle of the screen and
 * eases into and out of its pinned spot instead of stopping dead.
 *
 * Native sticky does the following; a scroll-linked animation adds a small
 * offset around the two points where it would start and stop, so the panel's
 * speed on screen goes smoothly between 1 (moving with the page) and 0 (held).
 * The offset is a quadratic bump that peaks at zone / 4 at the native switch
 * point and is zero at both ends of the zone.
 */
export type SoftStickyInput = {
  /** Panel's top in document coordinates when not stuck. */
  naturalTop: number;
  /** Bottom of the area the panel may stick within, in document coordinates. */
  limitBottom: number;
  /** Panel height. */
  height: number;
  /** Viewport height. */
  viewport: number;
  /** Smallest gap kept above the panel. */
  margin: number;
  /** Half the scroll distance over which each ease runs. */
  zone: number;
};

export type SoftSticky = {
  /** Sticky `top` in px that centres the panel, never less than the margin. */
  top: number;
  /** Half-length of each ease, in px of scroll; 0 means no easing. */
  zone: number;
  /** Scroll offsets where the ease into the pinned spot runs. */
  enter: [number, number];
  /** Scroll offsets where the ease out of the pinned spot runs. */
  leave: [number, number];
};

/** Returns null when the panel cannot stick (it is taller than the screen allows). */
export function softSticky(input: SoftStickyInput): SoftSticky | null {
  const { naturalTop, limitBottom, height, viewport, margin, zone } = input;
  if (height + 2 * margin > viewport) return null;
  const top = Math.max(margin, (viewport - height) / 2);
  // Scroll offsets where native sticky starts and stops holding the panel.
  const stick = naturalTop - top;
  const release = limitBottom - top - height;
  if (release <= stick) return { top, zone: 0, enter: [stick, stick], leave: [release, release] };
  // The ease into place cannot start before the page top, and the two eases must not overlap.
  const z = Math.max(0, Math.min(zone, stick, (release - stick) / 2));
  return { top, zone: z, enter: [stick - z, stick + z], leave: [release - z, release + z] };
}

/**
 * The extra offset the animation adds at a scroll position, for tests and as
 * the reference for the CSS keyframes: positive pushes the panel down.
 */
export function softOffset(geo: SoftSticky, scrollY: number): number {
  const z = geo.zone;
  if (z <= 0) return 0;
  const bump = (start: number) => {
    const v = scrollY - start;
    if (v <= 0 || v >= 2 * z) return 0;
    return v < z ? (v * v) / (4 * z) : ((v - 2 * z) * (v - 2 * z)) / (4 * z);
  };
  return bump(geo.enter[0]) - bump(geo.leave[0]);
}

/** Where the panel's top sits on screen at a scroll position, easing included. */
export function panelScreenTop(input: SoftStickyInput, geo: SoftSticky, scrollY: number): number {
  const native = Math.min(Math.max(input.naturalTop - scrollY, geo.top), input.limitBottom - input.height - scrollY);
  return native + softOffset(geo, scrollY);
}
