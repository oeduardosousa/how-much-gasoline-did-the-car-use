"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { useHistory } from "./HistoryProvider";
import { useFigures } from "./ResultPanel";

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="history-heading" tabIndex={-1} className="t-headline uppercase">
            {t("heading")}
          </h2>
          <p className="mt-2 text-ink-muted">{t("intro")}</p>
        </div>
        {entries.length > 0 &&
          (confirming === "all" ? (
            <div className="flex flex-wrap items-center gap-3" role="group" aria-label={t("clearAll")}>
              <p className="t-body-sm">{t("confirmClear", { count: entries.length })}</p>
              <button
                type="button"
                className="btn btn-secondary btn-danger"
                onClick={() => {
                  clear();
                  setConfirming(null);
                  setAnnounce(t("cleared"));
                  focusAfterDelete();
                }}
              >
                {ta("confirm")}
              </button>
              <button type="button" className="btn btn-secondary" autoFocus onClick={() => setConfirming(null)}>
                {ta("keep")}
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-secondary btn-danger" onClick={() => setConfirming("all")}>
              {t("clearAll")}
            </button>
          ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {!persistent && <p className="mt-4 plate t-body-sm">{t("storageError")}</p>}

      {!ready ? (
        <p className="mt-6 t-body-sm text-ink-muted">{te("loading")}</p>
      ) : entries.length === 0 ? (
        <p className="mt-6 border-2 border-dashed border-ink px-4 py-4">
          {t("empty")}{" "}
          <a href="#calculator" className="underline decoration-2 underline-offset-4 font-bold">
            {t("backToCalculator")}
          </a>
        </p>
      ) : (
        <div className="mt-6 border-2 border-ink">
          {/* Table from 640px; stacked rows below so nothing scrolls sideways. */}
          <table className="w-full text-left">
            <thead className="hidden sm:table-header-group">
              <tr className="bg-ink text-board">
                <th scope="col" className="t-label px-3 py-2">{t("date")}</th>
                <th scope="col" className="t-label px-3 py-2">{t("route")}</th>
                <th scope="col" className="t-label px-3 py-2">{t("car")}</th>
                <th scope="col" className="t-label px-3 py-2 text-right">{t("litres")}</th>
                <th scope="col" className="t-label px-3 py-2 text-right">{t("cost")}</th>
                <th scope="col" className="t-label px-3 py-2 text-right">
                  <span className="sr-only">{t("actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const date = format.dateTime(new Date(entry.savedAt), { dateStyle: "medium", timeStyle: "short" });
                return (
                  <tr key={entry.id} className="grid grid-cols-2 gap-x-3 gap-y-1 border-t-2 border-ink px-3 py-3 first:border-t-0 sm:table-row sm:px-0 sm:py-0">
                    <td className="col-span-2 t-body-sm text-ink-muted sm:px-3 sm:py-3 sm:text-ink">
                      <span className="num">{date}</span>
                    </td>
                    <td className="col-span-2 sm:px-3 sm:py-3">
                      <span className="block">{entry.route}</span>
                      <span className="t-body-sm text-ink-muted">
                        <span className="num">{fig.km(entry.distanceKm)} {tk("kmUnit")}</span>
                        {entry.sampleDistance && <span className="sample-tag ml-2">{t("sampleRoute")}</span>}
                      </span>
                    </td>
                    <td className="col-span-2 t-body-sm sm:px-3 sm:py-3">
                      {entry.car} · <span className={entry.fuel === "gasoline" ? "text-gasoline" : "text-ethanol"}>{tf(entry.fuel)}</span>
                    </td>
                    <td className="num t-data sm:px-3 sm:py-3 sm:text-right">
                      <span className="t-label mr-2 sm:hidden">{t("litres")}</span>
                      {fig.litres(entry.litres.likely)} {tr("unitL")}
                    </td>
                    <td className="num t-data text-right sm:px-3 sm:py-3">
                      <span className="t-label mr-2 sm:hidden">{t("cost")}</span>
                      {entry.cost !== null ? fig.money(entry.cost) : "—"}
                    </td>
                    <td className="col-span-2 sm:px-3 sm:py-3 sm:text-right">
                      {confirming === entry.id ? (
                        <span className="inline-flex flex-wrap items-center justify-end gap-2" role="group" aria-label={t("confirmDelete")}>
                          <span className="t-body-sm">{t("confirmDelete")}</span>
                          <button
                            type="button"
                            className="btn btn-secondary btn-danger"
                            onClick={() => {
                              remove(entry.id);
                              setConfirming(null);
                              setAnnounce(t("deleted"));
                              focusAfterDelete();
                            }}
                          >
                            {ta("confirm")}
                          </button>
                          <button type="button" className="btn btn-secondary" autoFocus onClick={() => setConfirming(null)}>
                            {ta("keep")}
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn-quiet text-error"
                          aria-label={t("deleteLabel", { date })}
                          onClick={() => setConfirming(entry.id)}
                        >
                          <Trash2 aria-hidden size={18} strokeWidth={2} />
                          {t("delete")}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
