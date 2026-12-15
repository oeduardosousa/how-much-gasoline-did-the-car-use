"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useHistory } from "./HistoryProvider";
import { nameCase } from "./CarInfo";
import { useFigures } from "./Answer";

/** Saved trips, kept in this browser only. */
export function HistorySection() {
  const t = useTranslations("history");
  const ta = useTranslations("actions");
  const tf = useTranslations("fuel");
  const tr = useTranslations("result");
  const te = useTranslations("errors");
  const tk = useTranslations("route");
  const format = useFormatter();
  const fig = useFigures();
  const { entries, ready, persistent, remove, clear } = useHistory();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");

  function focusAfterDelete() {
    requestAnimationFrame(() => document.getElementById("history-heading")?.focus());
  }

  return (
    <section id="history" aria-labelledby="history-heading" className="scroll-mt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id="history-heading" tabIndex={-1} className="h-section">
            {t("heading")}
          </h2>
          <p className="small muted mt-1">{t("intro")}</p>
        </div>
        {entries.length > 0 &&
          (confirming === "all" ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2" role="group" aria-label={t("clearAll")}>
              <p className="small">{t("confirmClear", { count: entries.length })}</p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  clear();
                  setConfirming(null);
                  setAnnounce(t("cleared"));
                  focusAfterDelete();
                }}
              >
                {ta("confirm")}
              </button>
              <button type="button" className="link action" autoFocus onClick={() => setConfirming(null)}>
                {ta("keep")}
              </button>
            </div>
          ) : (
            <button type="button" className="link action" onClick={() => setConfirming("all")}>
              {t("clearAll")}
            </button>
          ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {!persistent && <p className="error-text mt-4">{t("storageError")}</p>}

      {!ready ? (
        <p className="small muted mt-6">{te("loading")}</p>
      ) : entries.length === 0 ? (
        <p className="mt-5 max-w-[60ch]">
          {t("empty")}{" "}
          <a href="#calculator" className="link">
            {t("backToCalculator")}
          </a>
        </p>
      ) : (
        /* A table from 760px; stacked rows below so nothing scrolls sideways. */
        <table className="table mt-5">
          <thead className="max-sm:hidden">
            <tr>
              <th scope="col">{t("date")}</th>
              <th scope="col">{t("route")}</th>
              <th scope="col">{t("car")}</th>
              <th scope="col" className="text-right">
                {t("litres")}
              </th>
              <th scope="col" className="text-right">
                {t("cost")}
              </th>
              <th scope="col">
                <span className="sr-only">{t("actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const date = format.dateTime(new Date(entry.savedAt), { dateStyle: "medium", timeStyle: "short" });
              return (
                <tr key={entry.id} className="max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:border-t max-sm:border-hair max-sm:py-3">
                  <td className="small muted num max-sm:col-span-2 max-sm:border-0 max-sm:p-0">{date}</td>
                  <td className="max-sm:col-span-2 max-sm:border-0 max-sm:p-0">
                    <span className="block font-semibold">{entry.route}</span>
                    <span className="small muted">
                      <span className="num">
                        {fig.km(entry.distanceKm)} {tk("kmUnit")}
                      </span>
                      {entry.sampleDistance && <span className="ml-2 italic">{t("sampleRoute")}</span>}
                    </span>
                  </td>
                  <td className="small max-sm:col-span-2 max-sm:border-0 max-sm:p-0">
                    {nameCase(entry.car)}, <span className={entry.fuel === "ethanol" ? "text-ethanol" : undefined}>{tf(entry.fuel)}</span>
                  </td>
                  <td className="num font-bold sm:text-right max-sm:mt-1 max-sm:border-0 max-sm:p-0">
                    <span className="small muted mr-2 font-normal sm:hidden">{t("litres")}</span>
                    {fig.litres(entry.litres.likely)} {tr("unitL")}
                  </td>
                  <td className="num font-bold text-right max-sm:mt-1 max-sm:border-0 max-sm:p-0">
                    <span className="small muted mr-2 font-normal sm:hidden">{t("cost")}</span>
                    {entry.cost !== null ? fig.money(entry.cost) : <span className="small muted font-normal">{t("noCost")}</span>}
                  </td>
                  <td className="text-right max-sm:col-span-2 max-sm:border-0 max-sm:p-0">
                    {confirming === entry.id ? (
                      <span className="inline-flex flex-wrap items-center justify-end gap-x-4 gap-y-1" role="group" aria-label={t("confirmDelete")}>
                        <span className="small">{t("confirmDelete")}</span>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            remove(entry.id);
                            setConfirming(null);
                            setAnnounce(t("deleted"));
                            focusAfterDelete();
                          }}
                        >
                          {ta("confirm")}
                        </button>
                        <button type="button" className="link action" autoFocus onClick={() => setConfirming(null)}>
                          {ta("keep")}
                        </button>
                      </span>
                    ) : (
                      <button type="button" className="link action" aria-label={t("deleteLabel", { date })} onClick={() => setConfirming(entry.id)}>
                        {t("delete")}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
