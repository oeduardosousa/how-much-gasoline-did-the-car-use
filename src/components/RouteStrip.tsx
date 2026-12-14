"use client";

import { useRef } from "react";
import { EASE, gsap, MOTION_OK, MOTION_REDUCE, useGSAP } from "@/lib/motion";

type Leg = { label: string };

/**
 * The trip drawn like a highway route sign: a line with a numbered circle
 * per place and the leg distance on the line. Horizontal from 640px,
 * vertical below. The line draws through each stop when a route arrives.
 */
export function RouteStrip({ places, legs, drawKey }: { places: string[]; legs: Leg[]; drawKey: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const n = places.length;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ ok: MOTION_OK, reduce: MOTION_REDUCE }, (context) => {
        const root = ref.current;
        if (!root) return;
        const svgs = root.querySelectorAll("svg");
        svgs.forEach((svg) => {
          const line = svg.querySelector("[data-line]");
          const stops = svg.querySelectorAll("[data-stop]");
          const legsEls = svg.querySelectorAll("[data-leg]");
          if (!line) return;
          if (context.conditions?.reduce) {
            gsap.fromTo(svg, { opacity: 0 }, { opacity: 1, duration: 0.15 });
            return;
          }
          const length = (line as SVGGeometryElement).getTotalLength?.() ?? 400;
          // Constant 0.5ms per pixel, clamped to 400–1200ms.
          const duration = Math.min(1.2, Math.max(0.4, (length * 0.5) / 1000));
          const tl = gsap.timeline();
          tl.fromTo(line, { drawSVG: "0%" }, { drawSVG: "100%", duration, ease: "none" });
          stops.forEach((stop, i) => {
            const at = n > 1 ? (i / (n - 1)) * duration : 0;
            tl.fromTo(stop, { opacity: 0, scale: 0.9, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.12, ease: EASE.out }, at);
            const leg = legsEls[i - 1];
            if (leg) tl.fromTo(leg, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: "none" }, at + 0.05);
          });
        });
      });
      return () => mm.revert();
    },
    { dependencies: [drawKey], scope: ref },
  );

  if (n < 2) return null;

  const W = 640;
  const pad = 28;
  const step = (W - pad * 2) / (n - 1);
  const VH = 64 * (n - 1) + 56;
  const vStep = 64;

  return (
    <div ref={ref}>
      {/* Horizontal (≥640px) */}
      <svg viewBox={`0 0 ${W} 96`} className="hidden w-full sm:block" role="img" aria-hidden="true">
        <line data-line x1={pad} y1={40} x2={W - pad} y2={40} stroke="var(--color-ink)" strokeWidth={4} />
        {places.map((_, i) => (
          <g key={i} data-stop>
            <circle cx={pad + i * step} cy={40} r={14} fill="var(--color-ink)" />
            <text x={pad + i * step} y={45} textAnchor="middle" fontSize={14} fontWeight={800} fill="var(--color-board)" className="num">
              {i + 1}
            </text>
          </g>
        ))}
        {legs.map((leg, i) => (
          <text key={i} data-leg x={pad + (i + 0.5) * step} y={26} textAnchor="middle" fontSize={14} fontWeight={600} fill="var(--color-ink)" className="num">
            {leg.label}
          </text>
        ))}
        {places.map((place, i) => (
          <text
            key={`p${i}`}
            data-stop
            x={pad + i * step}
            y={78}
            textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
            fontSize={13}
            fill="var(--color-ink-muted)"
          >
            {place.length > 18 ? `${place.slice(0, 17)}…` : place}
          </text>
        ))}
      </svg>
      {/* Vertical (<640px) */}
      <svg viewBox={`0 0 320 ${VH}`} className="block w-full sm:hidden" role="img" aria-hidden="true">
        <line data-line x1={24} y1={28} x2={24} y2={28 + vStep * (n - 1)} stroke="var(--color-ink)" strokeWidth={4} />
        {places.map((place, i) => (
          <g key={i} data-stop>
            <circle cx={24} cy={28 + i * vStep} r={14} fill="var(--color-ink)" />
            <text x={24} y={33 + i * vStep} textAnchor="middle" fontSize={14} fontWeight={800} fill="var(--color-board)">
              {i + 1}
            </text>
            <text x={52} y={33 + i * vStep} fontSize={15} fill="var(--color-ink)">
              {place.length > 28 ? `${place.slice(0, 27)}…` : place}
            </text>
          </g>
        ))}
        {legs.map((leg, i) => (
          <text key={i} data-leg x={52} y={28 + (i + 0.5) * vStep + 5} fontSize={14} fontWeight={600} fill="var(--color-ink-muted)">
            {leg.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
