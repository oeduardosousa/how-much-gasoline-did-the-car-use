"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Lenis from "lenis";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Car } from "@/lib/cars/schema";
import { DEFAULT_CITY_SHARE, estimateTrip, tripCost } from "@/lib/estimate/estimate";
import { FACTORS, type FactorId } from "@/lib/estimate/sources";
import { parseLocaleNumber } from "@/lib/trip/compute";
import { EASE, gsap, MOTION_OK, MOTION_REDUCE, ScrollTrigger, useGSAP } from "@/lib/motion";
import { FlapText } from "./FlapText";
import { carLabel } from "./Nameplate";
import { useFigures } from "./ResultPanel";

const EXAMPLE_KM = 100;
const STEPS = ["s1", "s2", "s3", "s4", "s5"] as const;
const FACTOR_ROWS: FactorId[] = ["load", "aggressive-range", "aggressive-likely", "heavy-traffic"];

/**
 * "How the number is made": the one scroll-driven page. The board pins
 * while five steps scrub through it (desktop, motion allowed). Lenis
 * smooths the scroll here only, and is destroyed on unmount. With reduced
 * motion, or on small screens, it is a plain stacked article.
 */
export function Story({ car }: { car: Car }) {
  const t = useTranslations("story");
  const tm = useTranslations("method");
  const tf = useTranslations("fuel");
  const tfac = useTranslations("factors");
  const tr = useTranslations("result");
  const tc = useTranslations("car");
  const tp = useTranslations("prices");
  const format = useFormatter();
  const fig = useFigures();
  const root = useRef<HTMLDivElement>(null);
  const [price, setPrice] = useState("");

  const pair = car.kmPerLitre.gasoline!;
  const estimate = useMemo(() => estimateTrip({ distanceKm: EXAMPLE_KM, kmPerLitre: pair }), [pair]);
  const priceValue = parseLocaleNumber(price);
  const cost = priceValue && priceValue > 0 && priceValue <= 100 ? tripCost(estimate.litres, priceValue) : null;
  const cityKm = EXAMPLE_KM * DEFAULT_CITY_SHARE;
  const share = (estimate.litres.likely - estimate.litres.low) / (estimate.litres.high - estimate.litres.low);

  // Lenis: smooth scrolling on this page only, driven by GSAP's ticker.
  useEffect(() => {
    if (!window.matchMedia(MOTION_OK).matches) return;
    const lenis = new Lenis({ lerp: 0.12 });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MOTION_OK} and (min-width: 1024px)`, () => {
        const q = gsap.utils.selector(root);
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: q("[data-steps]")[0],
            start: "top top",
            end: "bottom bottom",
            scrub: 0.5,
            pin: q("[data-board]")[0],
            pinSpacing: false,
          },
        });
        // 1. The car's rows light up.
        tl.from(q("[data-b1]"), { opacity: 0.15, x: -16, stagger: 0.1, duration: 0.5, ease: EASE.out });
        // 2. The distance splits.
        tl.from(q("[data-b2-city]"), { scaleX: 0, transformOrigin: "left center", duration: 0.6 }, "+=0.4");
        tl.from(q("[data-b2-hwy]"), { scaleX: 0, transformOrigin: "right center", duration: 0.6 }, "<");
        tl.from(q("[data-b2-label]"), { opacity: 0, duration: 0.3 });
        // 3. Factors slide onto the board.
        tl.from(q("[data-b3]"), { opacity: 0, x: 24, stagger: 0.15, duration: 0.4, ease: EASE.out }, "+=0.4");
        // 4. The range forms around the likely value.
        tl.from(q("[data-b4-band]"), { scaleX: 0, transformOrigin: "left center", duration: 0.6, ease: EASE.out }, "+=0.4");
        tl.from(q("[data-b4-label]"), { opacity: 0, duration: 0.3 });
        // 5. Litres × price.
        tl.from(q("[data-b5]"), { opacity: 0, y: 12, duration: 0.4, ease: EASE.out }, "+=0.4");
        tl.to({}, { duration: 0.4 });
        // Road lane markings drift at 0.6× scroll speed behind the board.
        gsap.to(q("[data-lanes]"), {
          yPercent: -40,
          ease: "none",
          scrollTrigger: { trigger: q("[data-steps]")[0], start: "top bottom", end: "bottom top", scrub: true },
        });
      });
      mm.add(MOTION_REDUCE, () => {
        // Each step fades in once, nothing pinned or scrubbed.
        gsap.utils.toArray<HTMLElement>("[data-step]", root.current).forEach((el) => {
          gsap.from(el, { opacity: 0, duration: 0.3, scrollTrigger: { trigger: el, start: "top 85%", once: true } });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const kml = (v: number) => format.number(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return (
    <main ref={root}>
      <header className="mx-auto max-w-[1280px] px-4 pb-10 pt-10 sm:px-6 md:pt-16">
        <Link href="/" className="btn-quiet">
          <ArrowLeft aria-hidden size={20} strokeWidth={2} />
          {t("back")}
        </Link>
        <p className="t-label mt-8 text-ink-muted">{t("eyebrow")}</p>
        <h1 className="t-display mt-2 uppercase">{t("title")}</h1>
        <p className="mt-4 max-w-[60ch]">{t("intro")}</p>
        <p className="t-body-sm mt-2 max-w-[60ch] text-ink-muted">
          {t("example", { car: carLabel(car).replace(/ \d{4}$/, ""), year: car.year })}
        </p>
      </header>

      <div className="relative border-t-2 border-ink">
        <div className="mx-auto grid max-w-[1280px] gap-10 px-4 sm:px-6 md:grid-cols-12">
          {/* The board */}
          <div className="md:col-span-6 md:col-start-7 md:row-start-1">
            <div data-board className="relative overflow-hidden py-8 md:flex md:h-dvh md:items-center md:py-6">
              <div
                data-lanes
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-[-40%] left-1/2 w-2 -translate-x-1/2"
                style={{ backgroundImage: "repeating-linear-gradient(to bottom, var(--color-slat) 0 48px, transparent 48px 96px)" }}
              />
              <div className="relative w-full border-2 border-ink bg-board" aria-hidden="true">
                <div className="flex items-center justify-between border-b-2 border-ink px-4 py-2">
                  <span className="t-label">{carLabel(car)}</span>
                  <span className="t-label text-gasoline">{tf("gasoline")}</span>
                </div>
                <div className="slats p-1">
                  <div data-b1 className="flex items-center justify-between bg-slat px-4 py-2">
                    <span className="t-body-sm text-ink-muted">{tm("baseInmetro")} · {car.source.table}</span>
                  </div>
                  <div data-b1 className="flex items-baseline justify-between bg-slat px-4 py-1">
                    <span className="t-label">{tc("city")}</span>
                    <span className="t-headline num text-gasoline">{kml(pair.city)}</span>
                  </div>
                  <div data-b1 className="flex items-baseline justify-between bg-slat px-4 py-1">
                    <span className="t-label">{tc("highway")}</span>
                    <span className="t-headline num text-gasoline">{kml(pair.highway)}</span>
                  </div>
                </div>
                <div className="border-t-2 border-ink px-4 py-4">
                  <div className="flex h-5">
                    <div data-b2-city className="bg-ink" style={{ width: `${DEFAULT_CITY_SHARE * 100}%` }} />
                    <div data-b2-hwy className="border-2 border-ink" style={{ width: `${(1 - DEFAULT_CITY_SHARE) * 100}%` }} />
                  </div>
                  <p data-b2-label className="num t-body-sm mt-2">
                    {t("split", { km: fig.km(cityKm), hwy: fig.km(EXAMPLE_KM - cityKm) })}
                  </p>
                </div>
                <ul className="border-t-2 border-ink px-4 py-3 space-y-1.5">
                  {FACTOR_ROWS.map((id) => (
                    <li data-b3 key={id} className="flex flex-wrap items-center gap-2 t-body-sm">
                      <span className={`t-label border-2 border-ink px-1.5 ${FACTORS[id].status === "assumption" ? "bg-led-amber" : ""}`}>
                        {FACTORS[id].status === "assumption" ? tm("assumption", { date: format.dateTime(new Date(`${FACTORS[id].approvedOn}T12:00:00`), { dateStyle: "medium" }) }) : tm("cited")}
                      </span>
                      <span>{t(`factorNames.${id}`)}</span>
                    </li>
                  ))}
                </ul>
                <div className="on-panel border-t-4 border-ink bg-panel px-4 py-4 text-panel-text">
                  <p className="t-label">{t("boardLitres")}</p>
                  <p className="t-headline text-led-amber num">
                    {fig.litres(estimate.litres.likely)} {tr("unitL")}
                  </p>
                  <div className="relative mt-3 h-4 bg-led-unlit">
                    <div data-b4-band className="absolute inset-y-0 left-0 w-full border-2 border-panel-text" />
                    <div className="absolute inset-y-0 w-1 bg-led-amber" style={{ left: `calc(${share * 100}% - 2px)` }} />
                  </div>
                  <p data-b4-label className="num t-body-sm mt-1 flex justify-between text-panel-muted">
                    <span>
                      {t("boardLow")} {fig.litres(estimate.litres.low)} {tr("unitL")}
                    </span>
                    <span>
                      {t("boardHigh")} {fig.litres(estimate.litres.high)} {tr("unitL")}
                    </span>
                  </p>
                  <div data-b5 className="mt-4 flex items-end justify-between gap-3 border-t border-panel-muted pt-3">
                    <span className="t-label">{t("costLabel")}</span>
                    <span className="text-led-amber">
                      <FlapText text={cost ? fig.money(cost.likely) : t("costIdle")} className="t-title" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* The steps: real text, readable without animation. */}
          <ol data-steps className="md:col-span-6 md:col-start-1 md:row-start-1">
            {STEPS.map((step) => (
              <li key={step} data-step className="flex flex-col justify-center py-10 md:min-h-[90dvh] md:py-0">
                <h2 className="t-headline uppercase">{t(`steps.${step}.title`)}</h2>
                <p className="mt-4 max-w-[52ch] text-lg">{t(`steps.${step}.body`)}</p>
                {step === "s3" && (
                  <ul className="mt-6 max-w-[52ch] space-y-3 border-t-2 border-ink pt-4">
                    {FACTOR_ROWS.map((id) => (
                      <li key={id} className="t-body-sm">
                        <span className="t-label block">{t(`factorNames.${id}`)}</span>
                        {tfac(id)}
                      </li>
                    ))}
                  </ul>
                )}
                {step === "s5" && (
                  <div className="mt-6 max-w-xs">
                    <label htmlFor="story-price" className="t-label mb-2 block">
                      {t("priceLabel")}
                    </label>
                    <div className="field-unit">
                      <input
                        id="story-price"
                        type="text"
                        inputMode="decimal"
                        maxLength={8}
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        className="field num"
                      />
                      <span className="unit t-label" aria-hidden="true">
                        {tp("unit")}
                      </span>
                    </div>
                    <p className="num mt-3" aria-live="polite">
                      {cost ? `${t("costLabel")}: ${fig.money(cost.likely)} (${tr("costRange", { low: fig.money(cost.low), high: fig.money(cost.high) })})` : ""}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </main>
  );
}
