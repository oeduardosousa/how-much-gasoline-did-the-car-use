"use client";

import { useRef } from "react";
import { DUR, EASE, gsap, MOTION_OK, MOTION_REDUCE, useGSAP } from "@/lib/motion";

/**
 * Fuel-gauge bar. The scale runs from the low to the high end of the
 * estimate; the fill stops at the likely value. The ends carry the real
 * range values (no E/F: the car data has no tank size).
 */
export function Gauge({
  low,
  likely,
  high,
  lowLabel,
  highLabel,
  label,
  delay = 0.9,
}: {
  low: number;
  likely: number;
  high: number;
  lowLabel: string;
  highLabel: string;
  label: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const share = high > low ? Math.min(1, Math.max(0, (likely - low) / (high - low))) : 1;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ ok: MOTION_OK, reduce: MOTION_REDUCE }, (context) => {
        const fill = ref.current?.querySelector("[data-fill]");
        const ends = ref.current?.querySelectorAll("[data-end]");
        if (!fill || !ends) return;
        if (context.conditions?.reduce) {
          gsap.fromTo([fill, ...ends], { opacity: 0 }, { opacity: 1, duration: 0.15 });
          gsap.set(fill, { scaleX: share });
          return;
        }
        gsap.fromTo(fill, { scaleX: 0 }, { scaleX: share, duration: DUR.reveal, ease: EASE.out, delay });
        gsap.fromTo(ends, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "none", delay: delay + DUR.reveal });
      });
      return () => mm.revert();
    },
    { dependencies: [low, likely, high], scope: ref },
  );

  return (
    <div ref={ref} aria-hidden="true">
      <p className="t-label text-panel-text">{label}</p>
      <div className="relative mt-2 h-6 border-2 border-panel-text">
        <div className="absolute inset-0 bg-led-unlit" />
        <div data-fill className="absolute inset-0 origin-left bg-led-amber" style={{ transform: `scaleX(${share})` }} />
        {[0.25, 0.5, 0.75].map((tick) => (
          <span key={tick} className="absolute top-0 bottom-0 w-0.5 bg-panel" style={{ left: `${tick * 100}%` }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between t-data text-panel-muted t-body-sm">
        <span data-end className="num">{lowLabel}</span>
        <span data-end className="num">{highLabel}</span>
      </div>
    </div>
  );
}
