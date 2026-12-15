"use client";

import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { MAX_STOPS, type LatLng, type RouteErrorCode, type RouteResult } from "@/lib/maps/route";
import { FieldError, Notice, NumberField } from "./fields";
import { Loader } from "./Loader";
import { PlaceInput } from "./PlaceInput";

/** `at` is set when the name was picked from the suggestions. */
export type Place = { id: string; name: string; at?: LatLng };
export type RouteMode = "route" | "manual";
export type RouteStatus = "idle" | "loading" | "error" | "done";

export type FoundRoute = RouteResult & { labels: string[] };

export type RouteState = {
  mode: RouteMode;
  places: Place[];
  manualKm: string;
  status: RouteStatus;
  error?: RouteErrorCode;
  route: FoundRoute | null;
};

let counter = 0;
/** Only call from event handlers: ids must not differ between server and client renders. */
export function newPlace(name = ""): Place {
  counter += 1;
  return { id: `stop-${counter}`, name };
}

/** The places under the strip map, or the typed distance, with the route actions. */
export function RouteStep({
  state,
  setState,
  onFind,
  total,
  distanceError,
  errorId,
}: {
  state: RouteState;
  setState: (update: (s: RouteState) => RouteState) => void;
  onFind: () => void;
  /** The route's total, formatted, once it is found. */
  total: string | null;
  distanceError?: string;
  errorId: string;
}) {
  const t = useTranslations("route");
  const [announce, setAnnounce] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const [needPlaces, setNeedPlaces] = useState(false);
  const inputs = useRef<Map<string, HTMLInputElement>>(new Map());
  // Focus moves after React has committed the new list, never before.
  const afterCommit = useRef<(() => void) | null>(null);
  useEffect(() => {
    afterCommit.current?.();
    afterCommit.current = null;
  }, [state.places, state.mode]);
  const { places, mode } = state;
  const stops = places.length - 2;
  const last = places.length - 1;

  function nameAt(i: number) {
    if (i === 0) return t("origin");
    if (i === last) return t("destination");
    return t("stop", { n: i });
  }

  function update(change: (places: Place[]) => Place[]) {
    // Any edit makes the old route stale.
    setState((s) => ({ ...s, places: change(s.places), route: null, status: "idle", error: undefined }));
  }

  function move(from: number, to: number, viaKeyboard: boolean) {
    if (to < 0 || to >= places.length || from === to) return;
    const moved = places[from];
    update((list) => {
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    const label = moved.name.trim() || nameAt(from);
    setAnnounce(t("moved", { name: label, position: to + 1 }));
    if (viaKeyboard) {
      // Keep focus on the same control of the moved row.
      afterCommit.current = () => {
        const btn = document.querySelector<HTMLButtonElement>(`[data-move="${moved.id}-${to < from ? "up" : "down"}"]`);
        (btn ?? document.querySelector<HTMLButtonElement>(`[data-move="${moved.id}-${to < from ? "down" : "up"}"]`))?.focus();
      };
    }
  }

  function addStop() {
    const place = newPlace();
    update((list) => [...list.slice(0, -1), place, list[list.length - 1]]);
    afterCommit.current = () => inputs.current.get(place.id)?.focus();
  }

  function remove(i: number) {
    const neighbour = places[i + 1] ?? places[i - 1];
    update((list) => list.filter((_, k) => k !== i));
    afterCommit.current = () => inputs.current.get(neighbour.id)?.focus();
  }

  function find() {
    const ok = places[0].name.trim() && places[last].name.trim();
    setNeedPlaces(!ok);
    if (ok) onFind();
  }

  function setMode(next: RouteMode) {
    setState((s) => ({ ...s, mode: next }));
    afterCommit.current = () =>
      (next === "manual" ? document.getElementById("distance-km") : inputs.current.get(places[0].id))?.focus();
  }

  function onDrop(event: DragEvent, to: number) {
    event.preventDefault();
    if (dragging !== null) move(dragging, to, false);
    setDragging(null);
  }

  const errorText = state.error === "not-found" ? t("notFound") : state.error === "rate-limited" ? t("rateLimited") : t("mapsError");

  return (
    <div>
      <span id="distance-target" tabIndex={-1} />
      {mode === "manual" ? (
        <div className="pt-4 sm:max-w-xs">
          <NumberField
            id="distance-km"
            label={t("distance")}
            unit={t("kmUnit")}
            value={state.manualKm}
            decimals={1}
            grouped
            onChange={(v) => setState((s) => ({ ...s, manualKm: v }))}
            error={distanceError}
          />
        </div>
      ) : (
        <ol className="stops" aria-describedby={distanceError ? errorId : undefined}>
          {places.map((place, i) => {
            const label = nameAt(i);
            const display = place.name.trim() || label;
            const controls = [i > 0 && "up", i < last && "down", places.length > 2 && "remove"].filter(Boolean) as string[];
            return (
              <li
                key={place.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDrop(e, i)}
                className={dragging === i ? "opacity-50" : undefined}
              >
                <div className="stop-label">
                  <span
                    draggable
                    onDragStart={(e) => {
                      setDragging(i);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => setDragging(null)}
                    title={t("drag", { name: display })}
                    className="hidden cursor-grab text-ink-2 sm:inline-flex"
                    aria-hidden="true"
                  >
                    <GripVertical size={16} strokeWidth={2} />
                  </span>
                  <label htmlFor={`place-${place.id}`} className="label mb-1.5">
                    {label}
                  </label>
                </div>
                <div className="stop-field" style={{ "--controls": `${controls.length * 32 + 10}px` } as CSSProperties}>
                  <PlaceInput
                    id={`place-${place.id}`}
                    ref={(el) => {
                      if (el) inputs.current.set(place.id, el);
                      else inputs.current.delete(place.id);
                    }}
                    placeholder={t("placePlaceholder")}
                    value={place.name}
                    // An empty start or end is what the route error is about, so it is marked too.
                    invalid={(needPlaces || !!distanceError) && (i === 0 || i === last) && !place.name.trim()}
                    describedBy={needPlaces ? `${errorId}-places` : errorId}
                    onChange={(name, at) => {
                      update((list) => list.map((p) => (p.id === place.id ? { ...p, name, at } : p)));
                    }}
                  />
                  <div className="stop-controls">
                    {controls.includes("up") && (
                      <button
                        type="button"
                        className="btn-icon"
                        data-move={`${place.id}-up`}
                        aria-label={t("moveUp", { name: display })}
                        onClick={(e) => move(i, i - 1, e.detail === 0)}
                      >
                        <ArrowUp aria-hidden size={17} strokeWidth={2} />
                      </button>
                    )}
                    {controls.includes("down") && (
                      <button
                        type="button"
                        className="btn-icon"
                        data-move={`${place.id}-down`}
                        aria-label={t("moveDown", { name: display })}
                        onClick={(e) => move(i, i + 1, e.detail === 0)}
                      >
                        <ArrowDown aria-hidden size={17} strokeWidth={2} />
                      </button>
                    )}
                    {controls.includes("remove") && (
                      <button type="button" className="btn-icon" aria-label={t("remove", { name: display })} onClick={() => remove(i)}>
                        <X aria-hidden size={17} strokeWidth={2} />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      <div className="route-actions">
        {mode === "route" ? (
          <>
            <button type="button" className="link action" onClick={addStop} disabled={stops >= MAX_STOPS}>
              {t("addStop")}
            </button>
            <button type="button" className="btn" onClick={find} disabled={state.status === "loading"}>
              {state.status === "loading" ? t("finding") : t("find")}
            </button>
            <button type="button" className="link action" onClick={() => setMode("manual")}>
              {t("modeManual")}
            </button>
            {stops >= MAX_STOPS && <span className="small muted">{t("maxStops", { max: MAX_STOPS })}</span>}
            {state.status === "loading" && <Loader label={t("finding")} hideLabel />}
          </>
        ) : (
          <button type="button" className="link action" onClick={() => setMode("route")}>
            {t("modeRoute")}
          </button>
        )}
        {mode === "route" && total && (
          <p className="route-total num sm:ml-auto">
            <span className="sr-only">{t("total")} </span>
            {total}
          </p>
        )}
      </div>

      {mode === "route" && needPlaces && <FieldError id={`${errorId}-places`}>{t("needPlaces")}</FieldError>}
      {mode === "route" && state.status === "error" && (
        <Notice
          action={
            <button type="button" className="link action" onClick={() => setMode("manual")}>
              {t("useManual")}
            </button>
          }
        >
          {errorText}
        </Notice>
      )}
      {mode === "route" && <FieldError id={errorId}>{distanceError}</FieldError>}
    </div>
  );
}
