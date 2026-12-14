"use client";

import { useTranslations } from "next-intl";
import type { ExtractAssumption, ExtractField, ExtractResult } from "@/lib/trip/extract";

const LABEL_KEY: Record<ExtractField, string> = {
  cityShare: "details.cityShare",
  traffic: "details.traffic",
  airConditioning: "details.ac",
  extraLoadKg: "details.load",
};

/** Moves focus to the form control for a field, so each question is one keypress away. */
export function focusField(field: ExtractField) {
  const selector: Record<ExtractField, string> = {
    cityShare: "#city-unknown",
    traffic: 'input[name="traffic"]:checked',
    airConditioning: 'input[name="ac"]:checked',
    extraLoadKg: "#extra-load",
  };
  const el = document.querySelector<HTMLInputElement>(selector[field]);
  el?.focus();
  el?.scrollIntoView({ block: "center", behavior: "auto" });
}

const ASSUMED_FIELD: Record<ExtractAssumption, ExtractField> = {
  "mostly-highway": "cityShare",
  "mostly-city": "cityShare",
  "adult-weight": "extraLoadKg",
};

function FieldLinks({ fields }: { fields: ExtractField[] }) {
  const t = useTranslations();
  return (
    <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
      {fields.map((f) => (
        <li key={f}>
          <button type="button" className="btn-quiet text-left underline underline-offset-4" onClick={() => focusField(f)}>
            {t(LABEL_KEY[f])}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** What Gemini read, what the text did not say, and what it said two ways. Nothing is guessed. */
export function DescribeResult({ result }: { result: ExtractResult }) {
  const t = useTranslations("describe");
  const tfac = useTranslations("factors");
  const found = Object.values(result.fields).filter((v) => v !== null).length;
  return (
    <div className="space-y-3 border-2 border-ink p-3 t-body-sm">
      <p>{found > 0 ? t("done") : t("nothingFound")}</p>
      {result.assumed.length > 0 && (
        <div>
          <p className="font-semibold">{t("assumed")}</p>
          <ul className="mt-1 space-y-1">
            {result.assumed.map((a) => (
              <li key={a}>
                <span>{tfac(a)}</span>
                <FieldLinks fields={[ASSUMED_FIELD[a]]} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {result.contradictions.length > 0 && (
        <div>
          <p className="font-semibold">{t("contradictions")}</p>
          <FieldLinks fields={result.contradictions} />
        </div>
      )}
      {result.missing.length > 0 && (
        <div>
          <p className="font-semibold">{t("missing")}</p>
          <FieldLinks fields={result.missing} />
        </div>
      )}
      {result.askLoad && result.passengers !== null && <p>{t("askLoad", { count: result.passengers })}</p>}
    </div>
  );
}
