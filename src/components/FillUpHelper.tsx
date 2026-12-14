"use client";

import { useEffect, useId, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { KM_PER_LITRE_HARD } from "@/lib/cars/schema";
import { kmlFromFillUp, parseLocaleNumber, thousandsMark, type Fuel } from "@/lib/trip/compute";
import { NumberField, Segmented } from "./fields";

/** Works out km/L from two fill-ups, for cars the catalogue does not have. */
export function FillUpHelper({ defaultOpen = false, onUse }: { defaultOpen?: boolean; onUse: (fuel: Fuel, value: string) => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();
  const uid = useId();
  const panelId = `${uid}-panel`;
  const kmId = `${uid}-km`;
  const [open, setOpen] = useState(defaultOpen);
  const [fuel, setFuel] = useState<Fuel>("gasoline");
  const [km, setKm] = useState("");
  const [litres, setLitres] = useState("");

  // Arriving from "no car found": start at the first field.
  useEffect(() => {
    if (defaultOpen) document.getElementById(kmId)?.focus();
  }, [defaultOpen, kmId]);

  const kmValue = parseLocaleNumber(km, thousandsMark(locale));
  const litresValue = parseLocaleNumber(litres);
  const invalid = (raw: string, value: number | null) =>
    raw.trim() && !(value !== null && value > 0) ? t("car.fillUp.positive") : undefined;

  const result = kmlFromFillUp(kmValue, litresValue);
  const usable = result !== null && result >= KM_PER_LITRE_HARD.min && result <= KM_PER_LITRE_HARD.max;
  const shown = result === null ? "" : format.number(result, { maximumFractionDigits: 1, useGrouping: false });

  function use() {
    if (!usable) return;
    onUse(fuel, shown);
    setOpen(false);
  }

  return (
    <div>
      <button type="button" className="btn-quiet text-left" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        {t("car.fillUp.toggle")}
      </button>
      {open && (
        <div
          id={panelId}
          className="mt-2 space-y-4 border-l-4 border-ink pl-3 transition-opacity duration-200 ease-out starting:opacity-0"
          // Enter here means "use this value", not "calculate the whole trip".
          onKeyDown={(event) => {
            if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
              event.preventDefault();
              use();
            }
          }}
        >
          <p className="t-body-sm text-ink-muted">{t("car.fillUp.steps")}</p>
          <Segmented
            legend={t("car.fillUp.fuel")}
            name={`${uid}-fuel`}
            value={fuel}
            onChange={setFuel}
            options={[
              { value: "gasoline", label: t("fuel.gasoline") },
              { value: "ethanol", label: t("fuel.ethanol") },
            ]}
          />
          <NumberField
            id={kmId}
            label={t("car.fillUp.km")}
            unit={t("route.kmUnit")}
            decimals={1}
            grouped
            value={km}
            onChange={setKm}
            error={invalid(km, kmValue)}
          />
          <NumberField
            label={t("car.fillUp.litres")}
            unit={t("car.fillUp.litresUnit")}
            value={litres}
            onChange={setLitres}
            error={invalid(litres, litresValue)}
          />
          <p className={`t-body-sm ${result !== null && !usable ? "text-error" : ""}`} aria-live="polite">
            {result === null
              ? ""
              : usable
                ? t("car.fillUp.result", { value: shown })
                : t("car.fillUp.outOfRange", { value: shown, min: KM_PER_LITRE_HARD.min, max: KM_PER_LITRE_HARD.max })}
          </p>
          <button type="button" className="btn btn-secondary" disabled={!usable} onClick={use}>
            {t("car.fillUp.use")}
          </button>
        </div>
      )}
    </div>
  );
}
