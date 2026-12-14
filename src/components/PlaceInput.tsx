"use client";

import { useEffect, useId, useState, type KeyboardEvent, type Ref } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PLACE_TEXT_MAX } from "@/lib/maps/route";
import { loadMaps, mapsConfigured } from "@/lib/maps/loader";

type Suggestion = { placeId: string; main: string; secondary: string; full: string };

/** Characters typed before asking Google, and the pause after typing: each request is billed. */
const MIN_CHARS = 3;
const DEBOUNCE_MS = 350;
const MAX_SUGGESTIONS = 5;

/**
 * A place field with Google Places autocomplete. Without a browser key, or
 * when Places fails, it is a plain text field: the server routes typed text
 * as an address, so the route still works.
 */
export function PlaceInput({
  id,
  value,
  onChange,
  placeholder,
  ref,
}: {
  id: string;
  value: string;
  onChange: (text: string, placeId?: string) => void;
  placeholder: string;
  ref?: Ref<HTMLInputElement>;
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
    if (q.length < MIN_CHARS || !mapsConfigured()) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        await loadMaps(locale);
        const { AutocompleteSuggestion } = (await google.maps.importLibrary("places")) as google.maps.PlacesLibrary;
        const { suggestions: found } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: q,
          language: locale,
          region: "br",
        });
        if (cancelled) return;
        const list = found
          .map((s) => s.placePrediction)
          .filter((p): p is google.maps.places.PlacePrediction => !!p)
          .slice(0, MAX_SUGGESTIONS)
          .map((p) => ({
            placeId: p.placeId,
            main: p.mainText?.text ?? p.text.text,
            secondary: p.secondaryText?.text ?? "",
            full: p.text.text,
          }));
        setSuggestions(list);
        setActive(list.length ? 0 : -1);
      } catch {
        // Autocomplete is a convenience: on any failure the field stays a plain text input.
        if (!cancelled) setSuggestions([]);
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, locale]);

  function type(text: string) {
    onChange(text); // a typed edit drops any earlier picked place id
    setQuery(text);
    setOpen(true);
    if (text.trim().length < MIN_CHARS) setSuggestions([]);
  }

  function pick(s: Suggestion) {
    onChange(s.full.slice(0, PLACE_TEXT_MAX), s.placeId);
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
        className="field"
      />
      <div hidden={!showList} className="absolute left-0 right-0 top-full z-30 border-2 border-t-0 border-ink bg-board">
        <ul id={listId} role="listbox" aria-label={t("suggestions")}>
          {suggestions.map((s, i) => (
            <li
              key={s.placeId}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
              onMouseMove={() => setActive(i)}
              className={`cursor-pointer border-b-2 border-slat px-3 py-2.5 ${i === active ? "bg-slat shadow-[inset_4px_0_0_var(--color-ink)]" : ""}`}
            >
              <span className="block font-semibold">{s.main}</span>
              {s.secondary && <span className="t-body-sm block text-ink-muted">{s.secondary}</span>}
            </li>
          ))}
        </ul>
        <p className="t-body-sm px-3 py-1.5 text-right text-ink-muted" aria-hidden="true">
          {t("suggestionsBy")}
        </p>
      </div>
      <p className="sr-only" aria-live="polite">
        {showList ? t("suggestionsCount", { count: suggestions.length }) : ""}
      </p>
    </div>
  );
}
