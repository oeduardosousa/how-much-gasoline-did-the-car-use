"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { Car } from "@/lib/cars/schema";

export function carLabel(car: Pick<Car, "brand" | "model" | "version" | "year">): string {
  return `${car.brand} ${car.model} ${car.version} ${car.year}`.replace(/\s+/g, " ").trim();
}

function FuelChip({ fuel }: { fuel: Car["fuel"] }) {
  const t = useTranslations("fuel");
  return (
    <span className="t-label inline-flex min-h-6 items-center border-2 border-ink px-1.5" title={t(fuel)}>
      <span aria-hidden="true">{t(`short.${fuel}`)}</span>
      <span className="sr-only">{t(fuel)}</span>
    </span>
  );
}

/** Compact nameplate used in search results. */
export function NameplateRow({ car }: { car: Car }) {
  return (
    <span className="flex w-full flex-wrap items-center gap-x-3 gap-y-1">
      <span className="t-label text-ink-muted">{car.brand}</span>
      <span className="font-bold" style={{ fontVariationSettings: '"wdth" 85' }}>
        {car.model} <span className="font-normal">{car.version}</span>
      </span>
      <span className="ml-auto flex items-center gap-2">
        <span className="num t-data border-2 border-ink px-1.5">{car.year}</span>
        <span className="t-body-sm text-ink-muted">{car.engine} · {car.transmission}</span>
        <FuelChip fuel={car.fuel} />
      </span>
    </span>
  );
}

/** The selected car: identity, Inmetro figures and their source. */
export function Nameplate({ car, className = "border-2 border-ink" }: { car: Car; className?: string }) {
  const t = useTranslations("car");
  const tf = useTranslations("fuel");
  const format = useFormatter();
  const kml = (v: number) => format.number(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fuels = (["gasoline", "ethanol"] as const).filter((f) => car.kmPerLitre[f]);

  return (
    <div className={`flex flex-col ${className}`}>
      <div className="p-4">
        <p className="t-label text-ink-muted">{car.brand}</p>
        <p className="t-headline mt-1 break-words">{car.model}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="num t-data border-2 border-ink px-2 py-0.5">{car.year}</span>
          <span className="t-body-sm">{car.version}</span>
          <span className="t-body-sm text-ink-muted">
            {car.engine} · {car.transmission}
          </span>
          <FuelChip fuel={car.fuel} />
        </div>
      </div>
      <table className="w-full border-t-2 border-ink text-left">
        <thead>
          <tr className="bg-slat">
            <th scope="col" className="t-label px-4 py-2">
              <span className="sr-only">{t("fuelInTank")}</span>
            </th>
            <th scope="col" className="t-label px-2 py-2 text-right">{t("city")}</th>
            <th scope="col" className="t-label px-4 py-2 text-right">{t("highway")}</th>
          </tr>
        </thead>
        <tbody>
          {fuels.map((fuel) => {
            const pair = car.kmPerLitre[fuel]!;
            const color = fuel === "gasoline" ? "text-gasoline" : "text-ethanol";
            return (
              <tr key={fuel} className="border-t-2 border-ink">
                <th scope="row" className={`t-label px-4 py-2 ${color}`}>{tf(fuel)}</th>
                <td className={`num t-data px-2 py-2 text-right ${color}`}>
                  {kml(pair.city)} <span className="t-body-sm text-ink-muted">{t("kmlUnit")}</span>
                </td>
                <td className={`num t-data px-4 py-2 text-right ${color}`}>
                  {kml(pair.highway)} <span className="t-body-sm text-ink-muted">{t("kmlUnit")}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="t-body-sm mt-auto border-t-2 border-ink px-4 py-2 text-ink-muted">
        {t("source", { table: car.source.table, date: format.dateTime(new Date(`${car.source.tableDate}T12:00:00`), { dateStyle: "medium" }) })}{" "}
        {car.flags.length > 0 && <span className="text-ink">{t("flagged")}</span>}
      </p>
    </div>
  );
}
