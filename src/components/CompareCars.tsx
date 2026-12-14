"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { Car } from "@/lib/cars/schema";
import { computeTrip, type FuelLine, type TripResult } from "@/lib/trip/compute";
import { CarPicker } from "./CarPicker";
import { carLabel, Nameplate } from "./Nameplate";
import { useFigures, type Snapshot } from "./ResultPanel";

/** Same trip, same details and prices, two cars side by side. */
export function CompareCars({ snapshot }: { snapshot: Snapshot | null }) {
  const t = useTranslations("compare");
  const tr = useTranslations("result");
  const tf = useTranslations("fuel");
  const tc = useTranslations("car");
  const fig = useFigures();
  const [carB, setCarB] = useState<Car | null>(null);

  const resultB: TripResult | null = useMemo(() => {
    if (!snapshot || !carB) return null;
    const fuel = carB.kmPerLitre[snapshot.fuel] ? snapshot.fuel : carB.kmPerLitre.gasoline ? "gasoline" : "ethanol";
    return computeTrip(snapshot.conditions, carB.kmPerLitre, fuel, snapshot.prices);
  }, [snapshot, carB]);

  const a = snapshot?.result;
  const L = tr("unitL");

  function line(result: TripResult, fuel: "gasoline" | "ethanol"): FuelLine | undefined {
    return result.lines.find((l) => l.fuel === fuel);
  }

  type Row = { label: string; values: [string, string]; numbers: [number | null, number | null] };
  const rows: Row[] = [];
  if (a && resultB) {
    rows.push({
      label:
        a.main.fuel === resultB.main.fuel
          ? `${t("litres")} (${tf(a.main.fuel)})`
          : `${t("litres")} (${tf(a.main.fuel)} / ${tf(resultB.main.fuel)})`,
      values: [`${fig.litres(a.main.estimate.litres.likely)} ${L}`, `${fig.litres(resultB.main.estimate.litres.likely)} ${L}`],
      numbers: [a.main.estimate.litres.likely, resultB.main.estimate.litres.likely],
    });
    rows.push({
      label: t("range"),
      values: [
        `${fig.litres(a.main.estimate.litres.low)}–${fig.litres(a.main.estimate.litres.high)} ${L}`,
        `${fig.litres(resultB.main.estimate.litres.low)}–${fig.litres(resultB.main.estimate.litres.high)} ${L}`,
      ],
      numbers: [null, null],
    });
    for (const fuel of ["gasoline", "ethanol"] as const) {
      const la = line(a, fuel);
      const lb = line(resultB, fuel);
      const cost = (l?: FuelLine) => (l?.cost ? l.cost.likely : null);
      const text = (l?: FuelLine) => (!l ? t("noFigure") : l.cost ? fig.money(l.cost.likely) : `${fig.litres(l.estimate.litres.likely)} ${L}`);
      rows.push({
        label: fuel === "gasoline" ? t("costGasoline") : t("costEthanol"),
        values: [text(la), text(lb)],
        numbers: [cost(la) ?? (la ? la.estimate.litres.likely : null), cost(lb) ?? (lb ? lb.estimate.litres.likely : null)],
      });
    }
  }

  const diff = a && resultB && a.main.fuel === resultB.main.fuel ? a.main.estimate.litres.likely - resultB.main.estimate.litres.likely : 0;

  return (
    <section id="compare" aria-labelledby="compare-heading" className="scroll-mt-4">
      <h2 id="compare-heading" className="t-headline uppercase">
        {t("heading")}
      </h2>
      <p className="mt-2 max-w-[68ch] text-ink-muted">{t("intro")}</p>

      {!snapshot ? (
        <p className="mt-6 border-2 border-dashed border-ink px-4 py-4 max-w-[68ch]">{t("empty")}</p>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="t-label mb-2">
              {t("carA")} · <span className="text-ink-muted">{t("fromCalculator")}</span>
            </p>
            <div className="border-2 border-ink p-4">
              <p className="t-title break-words">{snapshot.carName}</p>
            </div>
          </div>
          <div>
            <p className="t-label mb-2">{t("carB")}</p>
            {carB ? (
              <div className="space-y-2">
                <Nameplate car={carB} />
                <button type="button" className="btn-quiet" onClick={() => setCarB(null)}>
                  {tc("change")}
                </button>
              </div>
            ) : (
              <CarPicker onPick={setCarB} />
            )}
          </div>
        </div>
      )}

      {snapshot && !carB && <p className="mt-4 t-body-sm text-ink-muted">{t("pickB")}</p>}

      {snapshot && carB && resultB && (
        <div className="mt-6 border-2 border-ink">
          <table className="w-full text-left">
            <caption className="sr-only">{t("heading")}</caption>
            <thead>
              <tr className="bg-ink text-board">
                <th scope="col" className="t-label px-3 py-2">
                  <span className="sr-only">{t("heading")}</span>
                </th>
                <th scope="col" className="t-label px-3 py-2 text-right">{t("carA")}</th>
                <th scope="col" className="t-label px-3 py-2 text-right">{t("carB")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const [x, y] = row.numbers;
                const lower = x !== null && y !== null && Math.abs(x - y) > 0.005 ? (x < y ? 0 : 1) : -1;
                return (
                  <tr key={row.label} className="border-t-2 border-ink odd:bg-slat">
                    <th scope="row" className="t-label px-3 py-3 align-top">{row.label}</th>
                    {row.values.map((value, i) => (
                      <td key={i} className={`px-3 py-3 text-right align-top ${lower === i ? "shadow-[inset_4px_0_0_var(--color-ink)]" : ""}`}>
                        <span className="num t-data block">{value}</span>
                        {lower === i && <span className="t-label">{t("lower")}</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {Math.abs(diff) > 0.05 && (
            <p className="border-t-2 border-ink px-3 py-3">
              {t("difference", { car: diff > 0 ? carLabel(carB) : snapshot.carName, litres: fig.litres(Math.abs(diff)) })}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
