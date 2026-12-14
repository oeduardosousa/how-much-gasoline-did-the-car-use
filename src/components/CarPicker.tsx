"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import type { Car } from "@/lib/cars/schema";
import { SEARCH_LIMITS } from "@/lib/cars/search";
import { Loader } from "./Loader";
import { NameplateRow } from "./Nameplate";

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
}: {
  onPick: (car: Car) => void;
  /** When given, a search with no match offers to measure km/L instead. */
  onMeasure?: () => void;
  invalid?: boolean;
  describedBy?: string;
  inputId?: string;
  autoFocus?: boolean;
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
      <label htmlFor={inputId ?? `${uid}-input`} className="t-label block mb-2">
        {t("label")}
      </label>
      <div className="relative">
        <Search aria-hidden size={20} strokeWidth={2} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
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
          className="field pl-11"
        />
        <ul
          id={listId}
          role="listbox"
          aria-label={t("label")}
          hidden={!showList}
          className="absolute left-0 right-0 top-full z-30 border-t-0 max-h-[min(60vh,420px)] overflow-y-auto border-2 border-ink bg-board"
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
              className={`cursor-pointer border-b-2 border-slat px-3 py-2.5 last:border-b-0 ${
                i === active ? "bg-slat shadow-[inset_4px_0_0_var(--color-ink)]" : ""
              }`}
            >
              <NameplateRow car={car} />
            </li>
          ))}
        </ul>
      </div>
      <div id={statusId} className="mt-2 empty:mt-0 t-body-sm text-ink-muted" aria-live="polite">
        {status === "loading" && <Loader label={t("searching")} />}
        {status === "error" && (
          <span className="flex flex-wrap items-center gap-x-3">
            <span className="text-error">{t("searchError")}</span>
            <button type="button" className="btn-quiet text-ink" onClick={() => setAttempt((n) => n + 1)}>
              {t("retry")}
            </button>
          </span>
        )}
        {status !== "loading" && status !== "error" && message}
      </div>
      {onMeasure && status === "done" && results.length === 0 && (
        <button type="button" className="btn btn-secondary mt-2" onClick={onMeasure}>
          {t("measureButton")}
        </button>
      )}
    </div>
  );
}
