"use client";

import { useTranslations } from "next-intl";
import type { ExtractField, ExtractResult } from "@/lib/trip/extract";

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

function FieldLinks({ fields }: { fields: ExtractField[] }) {
  const t = useTranslations();
  return (
    <ul className="flex flex-wrap gap-x-4">
      {fields.map((f) => (
        <li key={f}>
          <button type="button" className="link action" onClick={() => focusField(f)}>
            {t(LABEL_KEY[f])}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * What the text did not say and what it said two ways. Assumptions are not
 * repeated here: each one is written under the field it set.
 */
export function DescribeResult({ result }: { result: ExtractResult }) {
  const t = useTranslations("describe");
  const found = Object.values(result.fields).filter((v) => v !== null).length;
  return (
    <div className="mt-3 space-y-2 border-l-4 border-hair pl-4 small">
      <p>{found > 0 ? t("done") : t("nothingFound")}</p>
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
