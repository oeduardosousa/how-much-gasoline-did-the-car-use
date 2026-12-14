"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(useGSAP, DrawSVGPlugin, ScrollTrigger, CustomEase);

/** Motion tokens from DESIGN.md. */
export const EASE = {
  out: CustomEase.create("board-out", "0.23,1,0.32,1"),
  inOut: CustomEase.create("board-in-out", "0.77,0,0.175,1"),
  flapFall: CustomEase.create("flap-fall", "0.55,0,1,0.45"),
  flapLand: CustomEase.create("flap-land", "0.2,0.9,0.3,1"),
} as const;

export const DUR = {
  press: 0.1,
  hover: 0.12,
  ui: 0.2,
  flapHalf: 0.07,
  reveal: 0.6,
  staggerCell: 0.035,
  staggerRow: 0.06,
} as const;

export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const MOTION_REDUCE = "(prefers-reduced-motion: reduce)";

export { gsap, useGSAP, ScrollTrigger };
