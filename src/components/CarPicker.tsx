"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import type { Car } from "@/lib/cars/schema";
import { SEARCH_LIMITS } from "@/lib/cars/search";
import { Loader } from "./Loader";
import { CarRow } from "./CarInfo";

type Status = "idle" | "short" | "loading" | "error" | "done";

/**
 * ARIA combobox over the car catalogue. Search runs on the server; the
 * browser only ever holds the current results.
 */
export function CarPicker({
  onPick,
  onMeasure,
  invalid,
  describedBy,
  inputId,
  autoFocus = false,
  label,
}: {
  onPick: (car: Car) => void;
  /** When given, a search with no match offers to measure km/L instead. */
  onMeasure?: () => void;
  invalid?: boolean;
  describedBy?: string;
  inputId?: string;
  autoFocus?: boolean;
  /** Visible label; the search hint is the default. */
  label?: string;
}) {
  const t = useTranslations("car");
  const uid = useId();
  const listId = `${uid}-list`;
  const statusId = `${uid}-status`;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Car[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    const q = query.trim();
    if (q.length === 0) return;
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("loading");
      try {
        const res = await fetch(`/api/cars?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { cars: Car[] };
        setResults(data.cars);
        setActive(data.cars.length > 0 ? 0 : -1);
        setStatus("done");
      } catch (error) {
        if ((error as Error).name !== "AbortError") setStatus("error");
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, attempt]);

  function onChange(value: string) {
    setQuery(value);
    setOpen(true);
    const q = value.trim();
    if (q.length === 0) {
      setStatus("idle");
      setResults([]);
    } else if (q.length < 2) {
      setStatus("short");
      setResults([]);
    }
  }

  function pick(car: Car) {
    onPick(car);
    setOpen(false);
    setQuery("");
    setResults([]);
    setStatus("idle");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === "Enter") {
      if (open && active >= 0 && results[active]) {
        event.preventDefault();
        pick(results[active]);
      }
    } else if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
      } else {
        setQuery("");
      }
    } else if (event.key === "Home" && open && results.length) {
      setActive(0);
    } else if (event.key === "End" && open && results.length) {
      setActive(results.length - 1);
    }
  }

  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  const showList = open && status === "done" && results.length > 0;
  const message =
    status === "short"
      ? t("minChars")
      : status === "done" && results.length === 0
        ? t("noResults", { query: query.trim() })
        : status === "done"
          ? t("results", { count: results.length })
          : "";

  return (
    <div className="relative">
      <label htmlFor={inputId ?? `${uid}-input`} className="label">
        {label ?? t("label")}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={inputId ?? `${uid}-input`}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={[statusId, describedBy].filter(Boolean).join(" ")}
          autoComplete="off"
          spellCheck={false}
          maxLength={SEARCH_LIMITS.maxQueryLength}
          placeholder={t("placeholder")}
          value={query}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          className="field"
        />
        <ul
          id={listId}
          role="listbox"
          aria-label={label ?? t("label")}
          hidden={!showList}
          className="listbox"
        >
          {results.map((car, i) => (
            <li
              key={car.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(car)}
              onMouseMove={() => setActive(i)}
            >
              <CarRow car={car} />
            </li>
          ))}
        </ul>
      </div>
      <div id={statusId} className="small muted mt-2 empty:mt-0" aria-live="polite">
        {status === "loading" && <Loader label={t("searching")} />}
        {status === "error" && (
          <span className="flex flex-wrap items-center gap-x-3">
            <span className="text-road-dark">{t("searchError")}</span>
            <button type="button" className="link action" onClick={() => setAttempt((n) => n + 1)}>
              {t("retry")}
            </button>
          </span>
        )}
        {status !== "loading" && status !== "error" && message}
      </div>
      {onMeasure && status === "done" && results.length === 0 && (
        <button type="button" className="link action" onClick={onMeasure}>
          {t("measureButton")}
        </button>
      )}
    </div>
  );
}
