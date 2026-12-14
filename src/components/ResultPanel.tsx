"use client";

import { forwardRef, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check, Save } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { FACTORS, SOURCES, type FactorId, type SourceId } from "@/lib/estimate/sources";
import type { Fuel, KmlByFuel, Prices, TripConditions, TripResult } from "@/lib/trip/compute";
import { FlapText } from "./FlapText";
import { Gauge } from "./Gauge";

export type Snapshot = {
  id: string;
  result: TripResult;
  distanceKm: number;
  sampleDistance: boolean;
  kmlSource: "inmetro" | "manual";
  kml: KmlByFuel;
  carName: string;
  routeLabel: string;
  conditions: TripConditions;
  prices: Prices;
  fuel: Fuel;
};

export function useFigures() {
  const format = useFormatter();
  return {
    litres: (v: number) => format.number(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    money: (v: number) => format.number(v, { style: "currency", currency: "BRL" }),
    kml: (v: number) => format.number(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    km: (v: number) => format.number(v, { maximumFractionDigits: 1 }),
    pct: (v: number) => format.number(Math.round(v * 100)),
  };
}

const FUEL_COLOR: Record<Fuel, string> = { gasoline: "text-gasoline", ethanol: "text-ethanol" };

export const ResultPanel = forwardRef<HTMLHeadingElement, { snapshot: Snapshot | null; stale: boolean; onSave: () => void; saved: boolean }>(
  function ResultPanel({ snapshot, stale, onSave, saved }, headingRef) {
    const t = useTranslations("result");
    const tf = useTranslations("fuel");
    const ts = useTranslations("sample");
    const ta = useTranslations("actions");
    const fig = useFigures();
    const [announcement, setAnnouncement] = useState("");

    const main = snapshot?.result.main;
    const fuelName = main ? tf(main.fuel).toLowerCase() : "";

    useEffect(() => {
      if (!snapshot || !main) return;
      // Announce once, after the digits have settled.
      const timer = setTimeout(() => {
        const cost = main.cost ? t("announceCost", { cost: fig.money(main.cost.likely) }) : "";
        setAnnouncement(
          t("announce", {
            litres: fig.litres(main.estimate.litres.likely),
            fuel: fuelName,
            low: fig.litres(main.estimate.litres.low),
            high: fig.litres(main.estimate.litres.high),
            cost,
          }),
        );
      }, 1000);
      return () => clearTimeout(timer);
      // Only a new calculation should trigger a new announcement.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [snapshot?.id]);

    return (
      <div className="space-y-6">
        <section aria-labelledby="result-heading" className="on-panel border-t-4 border-ink bg-panel p-5 text-panel-text sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="result-heading" ref={headingRef} tabIndex={-1} className="t-label flex items-center gap-3">
              <span>{t("heading")}</span>
              <span className="border border-panel-muted px-1.5 py-0.5 text-led-amber">{t("estimate")}</span>
            </h2>
            {snapshot && (
              <a href="#method" className="t-label inline-flex min-h-11 items-center text-panel-text underline decoration-2 underline-offset-4">
                {t("method")}
              </a>
            )}
          </div>

          {!snapshot || !main ? (
            <div className="mt-6">
              <p className="t-board-xl text-led-amber" aria-hidden="true">
                <FlapText text={t("idleDigits")} /> <span className="t-board-lg text-panel-muted">{t("unitL")}</span>
              </p>
              <p className="mt-6 max-w-[40ch] text-panel-muted">{t("idle")}</p>
            </div>
          ) : (
            <div className="mt-5 space-y-6">
              {stale && <p className="t-body-sm border border-panel-muted px-3 py-2 text-panel-text">{t("stale")}</p>}
              <div>
                <p className="t-label text-panel-text">{t("litres", { fuel: tf(main.fuel) })}</p>
                <p className="mt-2 flex flex-wrap items-end gap-x-3 text-led-amber">
                  <FlapText text={fig.litres(main.estimate.litres.likely)} className="t-board-xl" />
                  <span className="t-board-lg text-panel-muted" aria-hidden="true">{t("unitL")}</span>
                </p>
                <p className="num mt-2 text-panel-muted">
                  {t("range", { low: fig.litres(main.estimate.litres.low), high: fig.litres(main.estimate.litres.high) })}
                </p>
              </div>
              <Gauge
                label={t("rangeGauge")}
                low={main.estimate.litres.low}
                likely={main.estimate.litres.likely}
                high={main.estimate.litres.high}
                lowLabel={`${fig.litres(main.estimate.litres.low)} ${t("unitL")}`}
                highLabel={`${fig.litres(main.estimate.litres.high)} ${t("unitL")}`}
              />
              <div className="border-t border-panel-muted pt-4">
                <p className="t-label text-panel-text">{t("cost")}</p>
                {main.cost ? (
                  <>
                    <p className="mt-2 text-led-amber">
                      <FlapText text={fig.money(main.cost.likely)} className="t-board-lg" />
                    </p>
                    <p className="num mt-2 text-panel-muted">
                      {t("costRange", { low: fig.money(main.cost.low), high: fig.money(main.cost.high) })}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-panel-muted">{t("noPrice", { fuel: fuelName })}</p>
                )}
              </div>
              <p className="num t-body-sm text-panel-muted">
                {t("distance", { km: fig.km(snapshot.distanceKm) })} · {t("kml", { value: fig.kml(main.estimate.kmPerLitre.likely) })}
              </p>
              {snapshot.sampleDistance && (
                <p className="t-body-sm flex items-start gap-2 border border-led-amber px-3 py-2 text-panel-text">
                  <span className="sample-tag shrink-0">{ts("tag")}</span>
                  {ts("resultWarning")}
                </p>
              )}
              <button type="button" className="btn btn-secondary w-full sm:w-auto" onClick={onSave} disabled={saved}>
                {saved ? <Check aria-hidden size={20} strokeWidth={2} /> : <Save aria-hidden size={20} strokeWidth={2} />}
                {saved ? ta("saved") : ta("save")}
              </button>
            </div>
          )}
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>
        </section>

        {snapshot && main && <FuelBoard snapshot={snapshot} />}
        {snapshot && main && <Method snapshot={snapshot} />}
      </div>
    );
  },
);

function FuelBoard({ snapshot }: { snapshot: Snapshot }) {
  const t = useTranslations("result");
  const tf = useTranslations("fuel");
  const fig = useFigures();
  const { lines, comparison } = snapshot.result;

  return (
    <section aria-labelledby="fuel-board-heading">
      <h3 id="fuel-board-heading" className="t-title uppercase mb-3">
        {t("fuelBoard")}
      </h3>
      <div className="slats border-2 border-ink bg-board p-1">
        {lines.map((line) => {
          const cheaper = comparison && comparison.cheaper === line.fuel;
          return (
            <div
              key={line.fuel}
              className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-slat px-4 py-3 ${
                cheaper ? "shadow-[inset_4px_0_0_var(--color-ink)] pl-6" : ""
              }`}
            >
              <div>
                <p className={`t-label ${FUEL_COLOR[line.fuel]}`}>{tf(line.fuel)}</p>
                {cheaper && <p className="t-label mt-1">{t("cheaper")}</p>}
                {comparison?.cheaper === "equal" && <p className="t-label mt-1">{t("equal")}</p>}
              </div>
              <div className="text-right">
                <p className={`t-board-lg ${FUEL_COLOR[line.fuel]}`}>
                  {line.cost ? fig.money(line.cost.likely) : `${fig.litres(line.estimate.litres.likely)} ${t("unitL")}`}
                </p>
                {line.cost && <p className="num t-body-sm text-ink-muted">{fig.litres(line.estimate.litres.likely)} {t("unitL")}</p>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 space-y-1 t-body-sm text-ink-muted">
        {lines.length === 1 ? (
          <p>{t("singleFuel", { fuel: tf(lines[0].fuel).toLowerCase() })}</p>
        ) : comparison ? (
          <>
            {comparison.cheaper !== "equal" && (
              <p className="text-ink">{t("saving", { fuel: tf(comparison.cheaper), amount: fig.money(comparison.saving) })}</p>
            )}
            <p>{t("breakEven", { price: fig.money(comparison.breakEvenEthanolPrice) })}</p>
          </>
        ) : (
          <p>{t("needBothPrices")}</p>
        )}
      </div>
    </section>
  );
}

function Method({ snapshot }: { snapshot: Snapshot }) {
  const t = useTranslations("method");
  const tr = useTranslations("result");
  const tfac = useTranslations("factors");
  const fig = useFigures();
  const format = useFormatter();
  const main = snapshot.result.main;
  const pair = snapshot.kml[main.fuel]!;
  const city = main.estimate.cityShare;
  const factors = main.estimate.factors;
  const sources = Array.from(new Set(factors.flatMap((id) => FACTORS[id].sources))) as SourceId[];

  function status(id: FactorId) {
    const f = FACTORS[id];
    if (f.status === "assumption") {
      return t("assumption", { date: format.dateTime(new Date(`${f.approvedOn}T12:00:00`), { dateStyle: "medium" }) });
    }
    return f.status === "cited" ? t("cited") : t("derived");
  }

  return (
    <section id="method" aria-labelledby="method-heading" className="border-2 border-ink p-4 sm:p-5 scroll-mt-4">
      <h3 id="method-heading" className="t-title uppercase">
        {tr("method")}
      </h3>
      <ol className="mt-3 list-decimal space-y-2 pl-5 max-w-[68ch]">
        <li>
          {t("base", {
            source: snapshot.kmlSource === "inmetro" ? t("baseInmetro") : t("baseManual"),
            city: fig.kml(pair.city),
            highway: fig.kml(pair.highway),
          })}
        </li>
        <li>{t("split", { km: fig.km(snapshot.distanceKm), city: fig.pct(city), highway: fig.pct(1 - city) })}</li>
      </ol>
      <h4 className="t-label mt-5">{t("factorsTitle")}</h4>
      <ul className="mt-2 divide-y-2 divide-slat border-y-2 border-ink">
        {factors.map((id) => (
          <li key={id} className="py-3">
            <span className={`t-label mr-2 inline-block border-2 border-ink px-1.5 ${FACTORS[id].status === "assumption" ? "bg-led-amber" : ""}`}>
              {status(id)}
            </span>
            <span className="t-body-sm">{tfac(id)}</span>
          </li>
        ))}
      </ul>
      {sources.length > 0 && (
        <>
          <h4 className="t-label mt-5">{t("sources")}</h4>
          <ul className="mt-2 space-y-1 t-body-sm">
            {sources.map((id) => (
              <li key={id}>
                <a href={SOURCES[id].url} className="underline decoration-2 underline-offset-4" target="_blank" rel="noreferrer">
                  {SOURCES[id].publisher}: {SOURCES[id].title}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href="/how-it-works" className="btn-quiet mt-4">
        {tr("methodLink")}
      </Link>
    </section>
  );
}
