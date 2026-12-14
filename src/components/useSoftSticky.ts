"use client";

import { useEffect, type RefObject } from "react";
import { softSticky } from "@/lib/soft-sticky";

const MARGIN = 24;
const ZONE = 140;
const WIDE = "(min-width: 768px)";

/**
 * Centres a sticky panel on screen and has it ease into and out of place.
 * Native sticky does the holding; the easing is a scroll-linked CSS animation
 * (see .soft-sticky in globals.css), so it runs with the scroll itself and
 * never lags behind it. Browsers without scroll-driven animations keep plain,
 * centred sticky.
 */
export function useSoftSticky(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = ref.current;
    const area = el?.parentElement;
    if (!el || !area || !enabled) return;
    const wide = window.matchMedia(WIDE);

    const clear = () => {
      el.style.removeProperty("top");
      el.style.removeProperty("--soft-bump");
      el.style.removeProperty("animation-range");
      delete el.dataset.soft;
    };

    const measure = () => {
      if (!wide.matches) return clear();
      const scroll = window.scrollY;
      // Where the panel sits when not stuck: the top of its grid row, which the form column shares.
      const row = el.previousElementSibling?.getBoundingClientRect();
      const box = area.getBoundingClientRect();
      if (!row) return clear();
      const geo = softSticky({
        naturalTop: row.top + scroll,
        limitBottom: box.bottom + scroll - parseFloat(getComputedStyle(area).paddingBottom),
        height: el.offsetHeight,
        viewport: window.innerHeight,
        margin: MARGIN,
        zone: ZONE,
      });
      if (!geo) return clear();
      el.style.top = `${geo.top}px`;
      if (geo.zone < 8) {
        el.style.removeProperty("animation-range");
        delete el.dataset.soft;
        return;
      }
      el.style.setProperty("--soft-bump", `${geo.zone / 4}px`);
      el.style.setProperty("animation-range", `${geo.enter[0]}px ${geo.enter[1]}px, ${geo.leave[0]}px ${geo.leave[1]}px`);
      el.dataset.soft = "";
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(area);
    window.addEventListener("resize", measure);
    wide.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      wide.removeEventListener("change", measure);
      clear();
    };
  }, [ref, enabled]);
}
