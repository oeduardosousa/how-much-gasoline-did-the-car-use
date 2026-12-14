"use client";

import { useRef } from "react";
import { flapSequence } from "@/lib/flap";
import { DUR, EASE, gsap, MOTION_OK, MOTION_REDUCE, useGSAP } from "@/lib/motion";

/**
 * Split-flap number. Each character has its own cell; a cell whose
 * character changes is remounted (its key holds the character) and flips
 * from the previous character to the new one. Purely visual: callers give
 * screen readers one sentence instead.
 */
export function FlapText({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef<string | null>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const before = previous.current;
      previous.current = text;
      if (before === null || before === text) return;
      const cells = Array.from(root.querySelectorAll<HTMLElement>("[data-flap]"));
      const mm = gsap.matchMedia();
      mm.add({ ok: MOTION_OK, reduce: MOTION_REDUCE }, (context) => {
        if (context.conditions?.reduce) {
          gsap.fromTo(root, { opacity: 0.25 }, { opacity: 1, duration: 0.15, ease: "none" });
          return;
        }
        const tl = gsap.timeline();
        cells.forEach((cell, i) => {
          const target = text[i];
          const from = before[i];
          if (from === target) return;
          const seq = flapSequence(from, target);
          const start = i * DUR.staggerCell;
          const flipTime = DUR.flapHalf * 2;
          // The cell shows the previous character first, then flips through the sequence.
          tl.set(cell, { textContent: from ?? " ", rotateX: 0 }, 0);
          seq.forEach((char, k) => {
            const t0 = start + k * flipTime;
            tl.to(cell, { rotateX: -90, duration: DUR.flapHalf, ease: EASE.flapFall }, t0)
              .set(cell, { textContent: char, rotateX: 90 }, t0 + DUR.flapHalf)
              .to(cell, { rotateX: 0, duration: DUR.flapHalf, ease: EASE.flapLand }, t0 + DUR.flapHalf);
          });
        });
      });
      return () => mm.revert();
    },
    { dependencies: [text], scope: ref },
  );

  return (
    <span ref={ref} className={`flap-row ${className}`} aria-hidden="true">
      {text.split("").map((char, i) => {
        const isDigit = /\d/.test(char);
        const isSep = !isDigit && /[.,\s ]/.test(char);
        return (
          <span key={`${i}-${char}`} className={`flap-cell ${isSep ? "is-sep" : ""} ${!isDigit && !isSep ? "is-wide" : ""}`}>
            <span data-flap className="flap-char">
              {char === " " || char === " " ? " " : char}
            </span>
          </span>
        );
      })}
    </span>
  );
}
