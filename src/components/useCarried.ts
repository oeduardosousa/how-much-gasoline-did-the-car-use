"use client";

import { useEffectEvent, useLayoutEffect, useRef } from "react";

/** In memory only: a reload starts empty. */
const kept = new Map<string, unknown>();

/**
 * Keeps form entries when the language changes. Each language is its own page,
 * which Next mounts or shows again from a hidden copy, so the page being left
 * hands its values to the one being shown. Layout effects do this: React runs
 * every cleanup of the leaving page before any setup of the arriving one.
 */
export function useCarried<T>(key: string, value: T, restore: (saved: T) => void) {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });

  const arrive = useEffectEvent(() => {
    if (!kept.has(key)) return;
    const saved = kept.get(key) as T;
    // So a cleanup before the next render (Strict Mode) hands on the same values.
    latest.current = saved;
    restore(saved);
  });

  useLayoutEffect(() => {
    arrive();
    return () => {
      kept.set(key, latest.current);
    };
  }, [key]);
}
