"use client";

import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { Car } from "@/lib/cars/schema";

/** Short all-caps words that are names, not acronyms. */
const TITLE_SHORT = new Set(["GOL", "UNO", "FOX", "RIO", "KIA", "RAM"]);
const KEEP = new Set(["TTRS"]);
const SPECIAL: Record<string, string> = { MCLAREN: "McLaren", SSANGYONG: "SsangYong" };

/**
 * The Inmetro table writes brands and models in capitals. Words of four or more
 * letters read better in title case; short ones are usually acronyms (BMW, WRX)
 * and stay as they are, as does anything with digits (HB20). Versions are shown
 * exactly as the table has them.
 */
export function nameCase(text: string): string {
  return text
    .split(" ")
    .map((word) =>
      word
        .split("-")
        .map((part) => {
          if (SPECIAL[part]) return SPECIAL[part];
          if (KEEP.has(part) || !/^\p{Lu}+$/u.test(part)) return part;
          return part.length >= 4 || TITLE_SHORT.has(part) ? part[0] + part.slice(1).toLowerCase() : part;
        })
        .join("-"),
    )
    .join(" ");
}

export function carName(car: Pick<Car, "brand" | "model">): string {
  return `${nameCase(car.brand)} ${nameCase(car.model)}`.replace(/\s+/g, " ").trim();
}

export function carLabel(car: Pick<Car, "brand" | "model" | "version" | "year">): string {
  return `${carName(car)} ${car.version} ${car.year}`.replace(/\s+/g, " ").trim();
}

function CarMeta({ car }: { car: Car }) {
  const tf = useTranslations("fuel");
  return (
    <>
      <span className="num">{car.year}</span>, {car.engine}, {car.transmission}, {tf(car.fuel)}
    </>
  );
}

/** One car in a search list. */
export function CarRow({ car }: { car: Car }) {
  return (
    <span className="block">
      <span className="block">
        <b className="font-bold">{carName(car)}</b> {car.version}
      </span>
      <span className="src block">
        <CarMeta car={car} />
      </span>
    </span>
  );
}

/** The chosen car: name, its Inmetro km/L by fuel and where the figures come from. */
export function CarSheet({ car, children, headingLevel = 3 }: { car: Car; children?: ReactNode; headingLevel?: 3 | 4 }) {
  const t = useTranslations("car");
  const tf = useTranslations("fuel");
  const format = useFormatter();
  const kml = (v: number) => format.number(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fuels = (["gasoline", "ethanol"] as const).filter((f) => car.kmPerLitre[f]);
  const Heading = headingLevel === 3 ? "h3" : "h4";

  return (
    <div>
      <Heading className="car-name">{carName(car)}</Heading>
      <p className="car-meta">
        {car.version}, <CarMeta car={car} />
      </p>
      <table className="kml-table num">
        <thead>
          <tr>
            <th scope="col">{t("kmlUnit")}</th>
            <th scope="col">{t("city")}</th>
            <th scope="col">{t("highway")}</th>
          </tr>
        </thead>
        <tbody>
          {fuels.map((fuel) => {
            const pair = car.kmPerLitre[fuel]!;
            return (
              <tr key={fuel} className={fuel === "ethanol" ? "text-ethanol" : undefined}>
                <th scope="row">{tf(fuel)}</th>
                <td>{kml(pair.city)}</td>
                <td>{kml(pair.highway)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="src mt-2">
        {t("source", { table: car.source.table, date: format.dateTime(new Date(`${car.source.tableDate}T12:00:00`), { dateStyle: "medium" }) })}
        {children}
      </p>
      {car.flags.length > 0 && <p className="error-text">{t("flagged")}</p>}
    </div>
  );
}
