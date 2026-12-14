"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { Car } from "@/lib/cars/schema";
import { computeTrip, FUELS, type FuelLine, type TripResult } from "@/lib/trip/compute";
import { CarPicker } from "./CarPicker";
import { carLabel, Nameplate } from "./Nameplate";
import { useFigures, type Snapshot } from "./ResultPanel";
import { useCarried } from "./useCarried";

const FUEL_COLOR = { gasoline: "text-gasoline", ethanol: "text-ethanol" } as const;
/** Litres are shown with one decimal, so a smaller gap reads as a tie. */
const TIE_LITRES = 0.05;

/**
 * Same trip, same details and prices, two cars side by side. One frame split
 * down the middle: each car's figures sit directly under its nameplate.
 */
export function CompareCars({ snapshot }: { snapshot: Snapshot | null }) {
  const t = useTranslations("compare");
  const tr = useTranslations("result");
  const tc = useTranslations("car");
  const fig = useFigures();
  const [carB, setCarB] = useState<Car | null>(null);
  useCarried("compare", carB, setCarB);

  const resultB: TripResult | null = useMemo(() => {
    if (!snapshot || !carB) return null;
    const fuel = carB.kmPerLitre[snapshot.fuel] ? snapshot.fuel : carB.kmPerLitre.gasoline ? "gasoline" : "ethanol";
    return computeTrip(snapshot.conditions, carB.kmPerLitre, fuel, snapshot.prices);
  }, [snapshot, carB]);

  const a = snapshot?.result;
  const diff = a && resultB && a.main.fuel === resultB.main.fuel ? a.main.estimate.litres.likely - resultB.main.estimate.litres.likely : 0;

  return (
    <section id="compare" aria-labelledby="compare-heading" className="scroll-mt-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="compare-heading" className="t-headline uppercase">
          {t("heading")}
        </h2>
        {carB && resultB && <span className="t-label border-2 border-ink px-1.5">{tr("estimate")}</span>}
      </div>
      <p className="mt-2 max-w-[68ch] text-ink-muted">{t("intro")}</p>

      {!snapshot || !a ? (
        <p className="mt-6 border-2 border-dashed border-ink px-4 py-4 max-w-[68ch]">{t("empty")}</p>
      ) : (
        <div className="mt-6 border-2 border-ink">
          <div className="grid sm:grid-cols-2">
            <div className="flex flex-col">
              <ColumnHead title={t("carA")} note={t("fromCalculator")} />
              {snapshot.car ? <Nameplate car={snapshot.car} className="grow" /> : <TypedPlate snapshot={snapshot} />}
            </div>
            <div className="flex flex-col border-t-2 border-ink sm:border-l-2 sm:border-t-0">
              <ColumnHead title={t("carB")}>
                {carB && (
                  <button type="button" className="btn-quiet text-board focus-visible:outline-led-amber" onClick={() => setCarB(null)}>
                    {tc("change")}
                  </button>
                )}
              </ColumnHead>
              {carB ? (
                <Nameplate car={carB} className="grow" />
              ) : (
                <div className="flex grow flex-col justify-center gap-3 p-4">
                  <p>{t("pickB")}</p>
                  <CarPicker onPick={setCarB} />
                </div>
              )}
            </div>
          </div>

          {carB && resultB && (
            <>
              {FUELS.map((fuel) => (
                <FuelRow
                  key={fuel}
                  fuel={fuel}
                  cars={[snapshot.carName, carLabel(carB)]}
                  lines={[a.lines.find((l) => l.fuel === fuel), resultB.lines.find((l) => l.fuel === fuel)]}
                />
              ))}
              {Math.abs(diff) > TIE_LITRES && (
                <p className="border-t-2 border-ink px-4 py-3">
                  {t("difference", { car: diff > 0 ? carLabel(carB) : snapshot.carName, litres: fig.litres(Math.abs(diff)) })}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function ColumnHead({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 bg-ink px-4 text-board">
      <p className="t-label">
        {title}
        {note && ` · ${note}`}
      </p>
      {children}
    </div>
  );
}

/** Car A when its km/L figures were typed: same place and weight as a nameplate. */
function TypedPlate({ snapshot }: { snapshot: Snapshot }) {
  const t = useTranslations("car");
  const tf = useTranslations("fuel");
  const fig = useFigures();
  return (
    <div className="flex grow flex-col justify-between">
      <p className="t-headline break-words p-4">{snapshot.carName}</p>
      <dl>
        {FUELS.filter((f) => snapshot.kml[f]).map((fuel) => (
          <div key={fuel} className={`flex justify-between gap-3 border-t-2 border-ink px-4 py-2 ${FUEL_COLOR[fuel]}`}>
            <dt className="t-label">{tf(fuel)}</dt>
            <dd className="num t-data">
              {fig.kml(snapshot.kml[fuel]!.city)} <span className="t-body-sm text-ink-muted">{t("kmlUnit")}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** One fuel for both cars: cost when there is a price, litres otherwise. */
function FuelRow({ fuel, cars, lines }: { fuel: keyof typeof FUEL_COLOR; cars: [string, string]; lines: [FuelLine?, FuelLine?] }) {
  const t = useTranslations("compare");
  const tr = useTranslations("result");
  const tf = useTranslations("fuel");
  const fig = useFigures();
  const [x, y] = lines.map((l) => l?.estimate.litres.likely);
  const lower = x !== undefined && y !== undefined && Math.abs(x - y) > TIE_LITRES ? (x < y ? 0 : 1) : -1;
  const priced = lines.some((l) => l?.cost);
  if (!lines.some(Boolean)) return null;

  return (
    <div className="border-t-2 border-ink">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 bg-slat px-4 py-2">
        <h3 className={`t-label ${FUEL_COLOR[fuel]}`}>{tf(fuel)}</h3>
        {!priced && <p className="t-body-sm text-ink-muted">{tr("noPrice", { fuel: tf(fuel).toLowerCase() })}</p>}
      </div>
      <dl className="grid grid-cols-2">
        {lines.map((line, i) => (
          <div key={i} className={`px-4 py-3 ${i === 1 ? "border-l-2 border-ink" : ""}`}>
            <dt className="sr-only">{cars[i]}</dt>
            <dd>
              {line ? (
                <>
                  <p className={`num t-headline ${FUEL_COLOR[fuel]}`}>
                    {line.cost ? fig.money(line.cost.likely) : `${fig.litres(line.estimate.litres.likely)} ${tr("unitL")}`}
                  </p>
                  {/* Two lines, not `.num` (nowrap): half of a 360px screen is too narrow for one. */}
                  {line.cost && (
                    <p className="t-body-sm mt-1 text-ink-muted tabular-nums">
                      {fig.litres(line.estimate.litres.likely)} {tr("unitL")}
                    </p>
                  )}
                  <p className="t-body-sm mt-1 text-ink-muted tabular-nums">
                    {tr("range", { low: fig.litres(line.estimate.litres.low), high: fig.litres(line.estimate.litres.high) })}
                  </p>
                  {lower === i && <p className="t-label mt-2 inline-block bg-ink px-1.5 py-0.5 text-board">{t("lower")}</p>}
                </>
              ) : (
                <p className="text-ink-muted">{t("noFigure")}</p>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
