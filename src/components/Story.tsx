"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Car } from "@/lib/cars/schema";
import { DEFAULT_CITY_SHARE, estimateTrip, tripCost } from "@/lib/estimate/estimate";
import { FACTORS, type FactorId } from "@/lib/estimate/sources";
import { parseLocaleNumber } from "@/lib/trip/compute";
import { useFigures } from "./Answer";
import { CarSheet, carName } from "./CarInfo";

const EXAMPLE_KM = 100;
const STEPS = ["s1", "s2", "s3", "s4", "s5"] as const;
const FACTOR_ROWS: FactorId[] = ["load", "heavy-traffic"];

/**
 * How the number is made: one example car and 100 km, worked through the same
 * functions as the calculator, as stops along a road. No scroll effects.
 */
export function Story({ car }: { car: Car }) {
  const t = useTranslations("story");
  const tm = useTranslations("method");
  const tfac = useTranslations("factors");
  const tr = useTranslations("result");
  const tp = useTranslations("prices");
  const fig = useFigures();
  const format = useFormatter();
  const [price, setPrice] = useState("");

  const pair = car.kmPerLitre.gasoline!;
  const estimate = useMemo(() => estimateTrip({ distanceKm: EXAMPLE_KM, kmPerLitre: pair }), [pair]);
  const priceValue = parseLocaleNumber(price);
  const cost = priceValue && priceValue > 0 && priceValue <= 100 ? tripCost(estimate.litres, priceValue) : null;
  const cityKm = EXAMPLE_KM * DEFAULT_CITY_SHARE;
  const hwyKm = EXAMPLE_KM - cityKm;
  /** Two decimals, so the two parts visibly add up. */
  const two = (v: number) => format.number(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const share = (estimate.litres.likely - estimate.litres.low) / (estimate.litres.high - estimate.litres.low);

  const figures: Record<(typeof STEPS)[number], React.ReactNode> = {
    s1: <CarSheet car={car} headingLevel={3} />,
    s2: (
      <div className="num">
        <div className="flex h-3.5" aria-hidden="true">
          <i className="block bg-[repeating-linear-gradient(135deg,#8d968f_0_3px,#fff_3px_6px)] shadow-[inset_0_0_0_1.5px_var(--color-field)]" style={{ width: `${DEFAULT_CITY_SHARE * 100}%` }} />
          <i className="block bg-road" style={{ width: `${(1 - DEFAULT_CITY_SHARE) * 100}%` }} />
        </div>
        <p className="split-labels mt-2">
          <span>{t("cityKm", { km: fig.km(cityKm) })}</span>
          <span>{t("hwyKm", { km: fig.km(hwyKm) })}</span>
        </p>
        <p className="mt-4">{t("divide", { km: fig.km(cityKm), kml: fig.kml(pair.city), litres: two(cityKm / pair.city) })}</p>
        <p>{t("divide", { km: fig.km(hwyKm), kml: fig.kml(pair.highway), litres: two(hwyKm / pair.highway) })}</p>
        <p className="mt-1 border-t border-hair pt-1 font-bold">{t("sum", { litres: two(cityKm / pair.city + hwyKm / pair.highway) })}</p>
      </div>
    ),
    s3: (
      <ul className="space-y-3">
        {FACTOR_ROWS.map((id) => (
          <li key={id} className="small">
            <span className="block font-bold">{t(`factorNames.${id}`)}</span>
            {FACTORS[id].status === "assumption" ? (
              <span className="italic text-note">
                <span className="sr-only">{tm("assumed")} </span>
                {tfac(id)}
              </span>
            ) : (
              tfac(id)
            )}
          </li>
        ))}
      </ul>
    ),
    s4: (
      <div className="num">
        <p className="answer-big">
          {fig.litres(estimate.litres.likely)}
          <small>{tr("unitL")}</small>
        </p>
        <div className="relative mt-5 h-1.5 bg-ink" aria-hidden="true">
          <i className="absolute -top-2 left-0 h-[22px] w-1 bg-ink" />
          <i className="absolute -top-2 right-0 h-[22px] w-1 bg-ink" />
          <i className="absolute -top-3 h-[30px] w-1.5 bg-road" style={{ left: `calc(${share * 100}% - 3px)` } as CSSProperties} />
        </div>
        <p className="split-labels mt-3">
          <span>{t("low", { litres: fig.litres(estimate.litres.low) })}</span>
          <span>{t("high", { litres: fig.litres(estimate.litres.high) })}</span>
        </p>
      </div>
    ),
    s5: (
      <div className="max-w-xs">
        <label htmlFor="story-price" className="label">
          {t("priceLabel")}
        </label>
        <div className="field-unit">
          <span className="prefix" aria-hidden="true">
            {tp("currency")}
          </span>
          <input
            id="story-price"
            type="text"
            inputMode="decimal"
            maxLength={8}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="field has-prefix num"
          />
          <span className="unit" aria-hidden="true">
            {tp("unit")}
          </span>
        </div>
        <p className="num mt-4" aria-live="polite">
          {cost ? (
            <>
              <span className="answer-cost block">{fig.money(cost.likely)}</span>
              <span className="small block">{tr("costRange", { low: fig.money(cost.low), high: fig.money(cost.high) })}</span>
            </>
          ) : (
            <span className="src">{t("costIdle")}</span>
          )}
        </p>
      </div>
    ),
  };

  return (
    <main className="wrap">
      <header className="pt-6 pb-10 sm:pt-10">
        <Link href="/" className="link action">
          {t("back")}
        </Link>
        <h1 className="trip-title mt-6">{t("title")}</h1>
        <p className="mt-3 max-w-[60ch]">{t("intro", { car: carName(car), year: car.year, km: EXAMPLE_KM })}</p>
      </header>

      <ol className="walk">
        {STEPS.map((step) => (
          <li key={step}>
            <div className="max-w-[52ch]">
              <h2 className="h-part">{t(`steps.${step}.title`)}</h2>
              <p className="mt-3">{t(`steps.${step}.body`)}</p>
            </div>
            <div className="mt-6 min-w-0 lg:mt-1">{figures[step]}</div>
          </li>
        ))}
      </ol>
    </main>
  );
}
