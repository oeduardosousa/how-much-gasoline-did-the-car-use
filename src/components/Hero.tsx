"use client";

import { useRef } from "react";
import { DUR, EASE, gsap, MOTION_OK, useGSAP } from "@/lib/motion";

const SEEN_KEY = "fuel-estimator:intro-seen";

/**
 * Hero question. First visit per session: the slat drops in and the
 * question flips in letter by letter (under 900ms). The form is usable
 * from the first frame; this only animates the heading.
 */
export function Hero({ question, lead }: { question: string; lead: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      let seen = true;
      try {
        seen = sessionStorage.getItem(SEEN_KEY) === "1";
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        // Storage blocked: skip the intro.
      }
      if (seen) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const slat = ref.current?.querySelector("[data-slat]");
        const chars = ref.current?.querySelectorAll("[data-char]");
        if (!slat || !chars) return;
        const tl = gsap.timeline();
        tl.from(slat, { y: -12, opacity: 0, duration: 0.36, ease: EASE.out });
        tl.from(
          chars,
          { rotateX: -90, opacity: 0, duration: DUR.flapHalf * 2, ease: EASE.flapLand, stagger: { amount: 0.42 } },
          0.12,
        );
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  const words = question.split(" ");

  return (
    <div ref={ref} className="mb-8">
      <div data-slat className="border-b-4 border-ink pb-4">
        <h1 className="t-display uppercase" style={{ perspective: "400px" }}>
          <span className="sr-only">{question}</span>
          <span aria-hidden="true">
            {words.map((word, w) => (
              <span key={w} className="inline-block whitespace-nowrap">
                {word.split("").map((char, i) => (
                  <span key={i} data-char className="inline-block">
                    {char}
                  </span>
                ))}
                {w < words.length - 1 && <span className="inline-block">&nbsp;</span>}
              </span>
            ))}
          </span>
        </h1>
      </div>
      <p className="mt-4 max-w-[52ch] text-ink-muted">{lead}</p>
    </div>
  );
}
