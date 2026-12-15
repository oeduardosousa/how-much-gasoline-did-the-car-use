"use client";

import { useEffect, useId, useState, type KeyboardEvent, type Ref } from "react";
import { useLocale, useTranslations } from "next-intl";
import { pauseUntil } from "@/lib/maps/suggestion-pause";
import { PLACE_QUERY_MIN, PLACE_TEXT_MAX, suggestionsSchema, type LatLng } from "@/lib/maps/route";

type Suggestion = { key: string; main: string; secondary: string; full: string; at: LatLng };

/** Pause after typing before asking: the free geocoding allowance is shared by every visitor. */
const DEBOUNCE_MS = 350;
/** No field asks before this time: set when the server says suggestions are unavailable. */
let pausedUntil = 0;

/** "Campinas, SP, Brasil" → main "Campinas", secondary "SP, Brasil". */
function split(label: string): { main: string; secondary: string } {
  const i = label.indexOf(",");
  return i < 0 ? { main: label, secondary: "" } : { main: label.slice(0, i), secondary: label.slice(i + 1).trim() };
}

/**
 * A place field with suggestions from openrouteservice (through /api/places,
 * so the key stays on the server). When suggestions fail it is a plain text
 * field: the server looks typed text up, so the route still works.
 */
export function PlaceInput({
  id,
  value,
  onChange,
  placeholder,
  ref,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (text: string, at?: LatLng) => void;
  placeholder: string;
  ref?: Ref<HTMLInputElement>;
  invalid?: boolean;
  /** The id of the error that explains why this field is marked invalid. */
  describedBy?: string;
}) {
  const t = useTranslations("route");
  const locale = useLocale();
  const uid = useId();
  const listId = `${uid}-list`;
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Only query after the user types, never for a value set by picking.
  const [query, setQuery] = useState<string | null>(null);

  useEffect(() => {
    const q = query?.trim() ?? "";
    if (q.length < PLACE_QUERY_MIN || Date.now() < pausedUntil) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: q.slice(0, PLACE_TEXT_MAX), locale });
        const response = await fetch(`/api/places?${params}`, { signal: controller.signal });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          pausedUntil = pauseUntil(response.status, body?.error, Date.now());
          throw new Error(String(response.status));
        }
        const parsed = suggestionsSchema.safeParse(await response.json());
        if (!parsed.success) throw new Error("bad suggestions");
        const list = parsed.data.suggestions.map((s, i) => ({ key: `${i}-${s.label}`, full: s.label, at: s.at, ...split(s.label) }));
        setSuggestions(list);
        setActive(list.length ? 0 : -1);
      } catch {
        // Suggestions are a convenience: on any failure the field stays a plain text input.
        if (!controller.signal.aborted) setSuggestions([]);
      }
    }, DEBOUNCE_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, locale]);

  function type(text: string) {
    onChange(text); // a typed edit drops any earlier picked coordinates
    setQuery(text);
    setOpen(true);
    if (text.trim().length < PLACE_QUERY_MIN) setSuggestions([]);
  }

  function pick(s: Suggestion) {
    onChange(s.full.slice(0, PLACE_TEXT_MAX), s.at);
    setQuery(null);
    setSuggestions([]);
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const showing = open && suggestions.length > 0;
    if (event.key === "ArrowDown" && suggestions.length) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(suggestions.length - 1, i + 1));
    } else if (event.key === "ArrowUp" && showing) {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === "Enter" && showing && active >= 0) {
      event.preventDefault();
      pick(suggestions[active]);
    } else if (event.key === "Escape" && showing) {
      event.preventDefault();
      setOpen(false);
    }
  }

  const showList = open && suggestions.length > 0;

  return (
    <div className="relative">
      <input
        ref={ref}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        maxLength={PLACE_TEXT_MAX}
        placeholder={placeholder}
        value={value}
        onChange={(e) => type(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? describedBy : undefined}
        className="field"
      />
      <div hidden={!showList} className="listbox">
        <ul id={listId} role="listbox" aria-label={t("suggestions")} className="m-0 list-none p-0">
          {suggestions.map((s, i) => (
            <li
              key={s.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
              onMouseMove={() => setActive(i)}
            >
              <span className="block font-semibold">{s.main}</span>
              {s.secondary && <span className="src block">{s.secondary}</span>}
            </li>
          ))}
        </ul>
        <p className="listbox-foot" aria-hidden="true">
          {t("suggestionsBy")}
        </p>
      </div>
      <p className="sr-only" aria-live="polite">
        {showList ? t("suggestionsCount", { count: suggestions.length }) : ""}
      </p>
    </div>
  );
}
