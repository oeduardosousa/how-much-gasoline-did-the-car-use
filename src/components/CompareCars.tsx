"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { Car } from "@/lib/cars/schema";
import { computeTrip, FUELS, type FuelLine, type TripResult } from "@/lib/trip/compute";
import { useFigures, type Snapshot } from "./Answer";
import { CarPicker } from "./CarPicker";
import { carLabel, CarSheet } from "./CarInfo";
import { useCarried } from "./useCarried";

/** Litres are shown with one decimal, so a smaller gap reads as a tie. */
const TIE_LITRES = 0.05;

/** Same trip, same conditions and prices, with a second car. */
export function CompareCars({ snapshot }: { snapshot: Snapshot | null }) {
  const t = useTranslations("compare");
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
      <h2 id="compare-heading" className="h-section">
        {t("heading")}
      </h2>
      <p className="small muted mt-1">{t("intro")}</p>

      {!snapshot || !a ? (
        <p className="mt-5 max-w-[60ch]">{t("empty")}</p>
      ) : (
        <>
          <div className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="label">{t("carA")}</p>
              {snapshot.car ? <CarSheet car={snapshot.car} headingLevel={3} /> : <TypedCar snapshot={snapshot} />}
            </div>
            <div className="min-w-0 max-sm:border-t max-sm:border-hair max-sm:pt-6 sm:border-l sm:border-hair sm:pl-10">
              <p className="label">{t("carB")}</p>
              {carB ? (
                <CarSheet car={carB} headingLevel={3}>
                  {" "}
                  <button type="button" className="link" onClick={() => setCarB(null)}>
                    {tc("change")}
                  </button>
                </CarSheet>
              ) : (
                <CarPicker onPick={setCarB} label={t("pickB")} />
              )}
            </div>
          </div>

          {carB && resultB && (
            <div className="mt-8">
              <table className="table num">
                <caption className="sr-only">{t("tableCaption")}</caption>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="sr-only">{t("fuel")}</span>
                    </th>
                    <th scope="col">{t("carA")}</th>
                    <th scope="col">{t("carB")}</th>
                  </tr>
                </thead>
                <tbody>
                  {FUELS.map((fuel) => (
                    <FuelRow key={fuel} fuel={fuel} lines={[a.lines.find((l) => l.fuel === fuel), resultB.lines.find((l) => l.fuel === fuel)]} />
                  ))}
                </tbody>
              </table>
              {Math.abs(diff) > TIE_LITRES && (
                <p className="mt-4 font-semibold">
                  {t("difference", { car: diff > 0 ? carLabel(carB) : snapshot.carName, litres: fig.litres(Math.abs(diff)) })}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Car A when its km/L figures were typed. */
function TypedCar({ snapshot }: { snapshot: Snapshot }) {
  const t = useTranslations("car");
  const tf = useTranslations("fuel");
  const fig = useFigures();
  return (
    <div>
      <h3 className="car-name">{snapshot.carName}</h3>
      <table className="kml-table num">
        <tbody>
          {FUELS.filter((f) => snapshot.kml[f]).map((fuel) => (
            <tr key={fuel} className={fuel === "ethanol" ? "text-ethanol" : undefined}>
              <th scope="row">{tf(fuel)}</th>
              <td>
                {fig.kml(snapshot.kml[fuel]!.city)} {t("kmlUnit")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One fuel for both cars: cost when there is a price, litres and range always. */
function FuelRow({ fuel, lines }: { fuel: (typeof FUELS)[number]; lines: [FuelLine?, FuelLine?] }) {
  const t = useTranslations("compare");
  const tr = useTranslations("result");
  const tf = useTranslations("fuel");
  const fig = useFigures();
  const [x, y] = lines.map((l) => l?.estimate.litres.likely);
  const lower = x !== undefined && y !== undefined && Math.abs(x - y) > TIE_LITRES ? (x < y ? 0 : 1) : -1;
  if (!lines.some(Boolean)) return null;

  return (
    <tr className={fuel === "ethanol" ? "text-ethanol" : undefined}>
      <th scope="row" className="font-semibold">
        {tf(fuel)}
      </th>
      {lines.map((line, i) => (
        <td key={i}>
          {line ? (
            <>
              <span className="block font-bold">
                {fig.litres(line.estimate.litres.likely)} {tr("unitL")}
                {line.cost && <span className="block font-semibold">{fig.money(line.cost.likely)}</span>}
              </span>
              <span className="small block text-ink-2">
                {tr("range", { low: fig.litres(line.estimate.litres.low), high: fig.litres(line.estimate.litres.high) })}
              </span>
              {lower === i && <span className="small block font-semibold text-ink">{t("lower")}</span>}
            </>
          ) : (
            <span className="small text-ink-2">{t("noFigure")}</span>
          )}
        </td>
      ))}
    </tr>
  );
}
