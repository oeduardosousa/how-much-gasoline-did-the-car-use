"use client";

import { useEffect, useState, type Ref } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Car } from "@/lib/cars/schema";
import { FACTORS, SOURCES, type FactorId, type SourceId } from "@/lib/estimate/sources";
import { formatMoney, type Fuel, type KmlByFuel, type Prices, type TripConditions, type TripResult } from "@/lib/trip/compute";
import { tickStep } from "@/lib/trip/ticks";

export type Snapshot = {
  id: string;
  result: TripResult;
  distanceKm: number;
  kmlSource: "inmetro" | "manual";
  kml: KmlByFuel;
  /** The catalogue car, or null when the km/L figures were typed. */
  car: Car | null;
  carName: string;
  routeLabel: string;
  conditions: TripConditions;
  /** Assumptions that filled trip conditions from the description. */
  assumed: FactorId[];
  prices: Prices;
  fuel: Fuel;
};

export function useFigures() {
  const format = useFormatter();
  const locale = useLocale();
  return {
    litres: (v: number) => format.number(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    money: (v: number) => formatMoney(v, locale),
    kml: (v: number) => format.number(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    km: (v: number) => format.number(v, { maximumFractionDigits: 1 }),
    pct: (v: number) => format.number(Math.round(v * 100)),
  };
}

/** The estimate for the trip, under the button that made it. */
export function Answer({
  snapshot,
  stale,
  onSave,
  saved,
  headingRef,
}: {
  snapshot: Snapshot;
  stale: boolean;
  onSave: () => void;
  saved: boolean;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const t = useTranslations("result");
  const tf = useTranslations("fuel");
  const ta = useTranslations("actions");
  const fig = useFigures();
  const [announcement, setAnnouncement] = useState("");
  const main = snapshot.result.main;
  const { litres } = main.estimate;
  const step = tickStep(litres.likely);

  useEffect(() => {
    // Set after mount so the live region is already in the page when it changes.
    const timer = setTimeout(() => {
      const cost = main.cost ? t("announceCost", { cost: fig.money(main.cost.likely) }) : "";
      setAnnouncement(
        t("announce", {
          litres: fig.litres(litres.likely),
          fuel: tf(main.fuel).toLowerCase(),
          low: fig.litres(litres.low),
          high: fig.litres(litres.high),
          cost,
        }),
      );
    }, 300);
    return () => clearTimeout(timer);
    // Only a new calculation should trigger a new announcement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.id]);

  return (
    <section aria-labelledby="result-heading" className="mt-8">
      {stale && (
        <p className="small mb-3 font-semibold" role="status">
          {t("stale")}
        </p>
      )}
      <div key={snapshot.id} className={`answer is-new ${stale ? "is-stale" : ""}`}>
        <h3 id="result-heading" ref={headingRef} tabIndex={-1} className="label">
          {t("heading")}
        </h3>
        <p className="answer-big num">
          {fig.litres(litres.likely)}
          <small>{t("litresOf", { fuel: tf(main.fuel).toLowerCase() })}</small>
        </p>
        {main.cost ? (
          <p className="answer-cost num">{fig.money(main.cost.likely)}</p>
        ) : (
          <p className="small muted mt-2">{t("noPrice", { fuel: main.fuel })}</p>
        )}
        <p className="mt-3">
          {main.cost
            ? t("rangeCost", {
                low: fig.litres(litres.low),
                high: fig.litres(litres.high),
                costLow: fig.money(main.cost.low),
                costHigh: fig.money(main.cost.high),
              })
            : t("range", { low: fig.litres(litres.low), high: fig.litres(litres.high) })}
        </p>
        <p className="src mt-1">
          {t("kml", { value: fig.kml(main.estimate.kmPerLitre.likely) })}
          {step !== null && !stale && ` ${t("ticks", { step })}`}
        </p>

        <FuelRows snapshot={snapshot} />

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" className="btn btn-dark" onClick={onSave} disabled={saved}>
            {saved ? ta("saved") : ta("save")}
          </button>
          <a href="#compare" className="link action">
            {t("compareLink")}
          </a>
        </div>

        <details className="method">
          <summary>{t("method")}</summary>
          <Method snapshot={snapshot} />
        </details>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}

/** Gasoline and ethanol for the same trip, and which one pays. */
function FuelRows({ snapshot }: { snapshot: Snapshot }) {
  const t = useTranslations("result");
  const tf = useTranslations("fuel");
  const fig = useFigures();
  const { lines, comparison } = snapshot.result;

  return (
    <div className="mt-6">
      <h4 className="font-bold">{t("fuelBoard")}</h4>
      <dl className="fuel-rows num">
        {lines.map((line) => (
          <div key={line.fuel} className={line.fuel === "ethanol" ? "text-ethanol" : undefined}>
            <dt className="font-semibold">{tf(line.fuel)}</dt>
            <dd>
              {fig.litres(line.estimate.litres.likely)} {t("unitL")}
            </dd>
            <dd>{line.cost ? fig.money(line.cost.likely) : ""}</dd>
          </div>
        ))}
      </dl>
      <div className="small mt-3 space-y-1">
        {lines.length === 1 ? (
          <p className="muted">{t(snapshot.car ? "singleFuel" : "singleFuelTyped", { fuel: tf(lines[0].fuel).toLowerCase() })}</p>
        ) : comparison ? (
          <>
            <p>
              {comparison.cheaper === "equal"
                ? t("equal")
                : t("saving", { fuel: comparison.cheaper, amount: fig.money(comparison.saving) })}
            </p>
            <p>{t("breakEven", { price: fig.money(comparison.breakEvenEthanolPrice) })}</p>
          </>
        ) : (
          <p className="muted">{t("needBothPrices")}</p>
        )}
      </div>
    </div>
  );
}

/** Where each number comes from. Assumptions are in blue italic; nothing else is tagged. */
function Method({ snapshot }: { snapshot: Snapshot }) {
  const t = useTranslations("method");
  const tr = useTranslations("result");
  const tfac = useTranslations("factors");
  const fig = useFigures();
  const main = snapshot.result.main;
  const pair = snapshot.kml[main.fuel]!;
  const city = main.estimate.cityShare;
  const factors = [...main.estimate.factors, ...snapshot.assumed];
  const sources = Array.from(new Set(factors.flatMap((id) => FACTORS[id].sources))) as SourceId[];

  return (
    <div className="small max-w-[68ch] space-y-4 pb-2" id="method">
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>
          {t(snapshot.kmlSource === "inmetro" ? "baseInmetro" : "baseManual", {
            city: fig.kml(pair.city),
            highway: fig.kml(pair.highway),
          })}
        </li>
        <li>{t("split", { km: fig.km(snapshot.distanceKm), city: fig.pct(city), highway: fig.pct(1 - city) })}</li>
      </ol>
      <div>
        <h4 className="font-bold">{t("factorsTitle")}</h4>
        <ul className="mt-1 space-y-1.5">
          {factors.map((id) =>
            FACTORS[id].status === "assumption" ? (
              <li key={id} className="italic text-note">
                <span className="sr-only">{t("assumed")} </span>
                {tfac(id)}
              </li>
            ) : (
              <li key={id}>{tfac(id)}</li>
            ),
          )}
        </ul>
      </div>
      {sources.length > 0 && (
        <div>
          <h4 className="font-bold">{t("sources")}</h4>
          <ul className="mt-1 space-y-1">
            {sources.map((id) => (
              <li key={id}>
                <a href={SOURCES[id].url} className="link" target="_blank" rel="noreferrer">
                  {SOURCES[id].publisher}: {SOURCES[id].title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link href="/how-it-works" className="link action">
        {tr("methodLink")}
      </Link>
    </div>
  );
}
