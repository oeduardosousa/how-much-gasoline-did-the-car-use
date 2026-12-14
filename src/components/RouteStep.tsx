"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, GripVertical, MapPin, Plus, X } from "lucide-react";
import type { SampleRoute } from "@/lib/sample/sample";
import { FieldError, NumberField, SampleNote, WarningPlate } from "./fields";
import { Loader } from "./Loader";
import { RouteStrip } from "./RouteStrip";

export const MAX_STOPS = 10;

export type Place = { id: string; name: string };
export type RouteMode = "route" | "manual";
export type RouteStatus = "idle" | "loading" | "error" | "done";

export type RouteState = {
  mode: RouteMode;
  places: Place[];
  manualKm: string;
  status: RouteStatus;
  route: SampleRoute | null;
};

let counter = 0;
/** Only call from event handlers: ids must not differ between server and client renders. */
export function newPlace(name = ""): Place {
  counter += 1;
  return { id: `stop-${counter}`, name };
}

export function RouteStep({
  state,
  setState,
  onFind,
  distanceError,
  errorId,
}: {
  state: RouteState;
  setState: (update: (s: RouteState) => RouteState) => void;
  onFind: () => void;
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
  }, [state.places]);
  const { places, mode } = state;
  const stops = places.length - 2;

  function nameAt(i: number) {
    if (i === 0) return t("origin");
    if (i === places.length - 1) return t("destination");
    return t("stop", { n: i });
  }

  function update(change: (places: Place[]) => Place[]) {
    // Any edit makes the old route stale.
    setState((s) => ({ ...s, places: change(s.places), route: null, status: "idle" }));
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
        (btn && !btn.disabled ? btn : document.querySelector<HTMLButtonElement>(`[data-move="${moved.id}-${to < from ? "down" : "up"}"]`))?.focus();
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
    const ok = places[0].name.trim() && places[places.length - 1].name.trim();
    setNeedPlaces(!ok);
    if (ok) onFind();
  }

  function onDrop(event: DragEvent, to: number) {
    event.preventDefault();
    if (dragging !== null) move(dragging, to, false);
    setDragging(null);
  }

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="sr-only">{t("distance")}</legend>
        <div className="seg t-label">
        {(["route", "manual"] as const).map((m) => (
          <label key={m}>
            <input
              type="radio"
              name="route-mode"
              checked={mode === m}
              onChange={() => setState((s) => ({ ...s, mode: m }))}
            />
            <span>{m === "route" ? t("modeRoute") : t("modeManual")}</span>
          </label>
        ))}
        </div>
      </fieldset>

      {mode === "manual" ? (
        <NumberField
          id="distance-km"
          label={t("distance")}
          unit={t("kmUnit")}
          value={state.manualKm}
          decimals={1}
          onChange={(v) => setState((s) => ({ ...s, manualKm: v }))}
          hint={t("distanceHint")}
          error={distanceError}
        />
      ) : (
        <>
          <ol className="space-y-2" aria-describedby={distanceError ? errorId : undefined}>
            {places.map((place, i) => {
              const label = nameAt(i);
              const display = place.name.trim() || label;
              return (
                <li
                  key={place.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => onDrop(e, i)}
                  className={`flex items-end gap-2 ${dragging === i ? "opacity-50" : ""}`}
                >
                  <span
                    draggable
                    onDragStart={(e) => {
                      setDragging(i);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => setDragging(null)}
                    title={t("drag", { name: display })}
                    className="hidden h-[52px] w-8 shrink-0 cursor-grab items-center justify-center sm:flex"
                    aria-hidden="true"
                  >
                    <GripVertical size={20} strokeWidth={2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`place-${place.id}`} className="t-label mb-1 flex items-center gap-2">
                      <span className="num inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-board text-xs" aria-hidden="true">
                        {i + 1}
                      </span>
                      {label}
                    </label>
                    <input
                      id={`place-${place.id}`}
                      ref={(el) => {
                        if (el) inputs.current.set(place.id, el);
                        else inputs.current.delete(place.id);
                      }}
                      type="text"
                      autoComplete="off"
                      maxLength={120}
                      placeholder={t("placePlaceholder")}
                      value={place.name}
                      onChange={(e) => {
                        const name = e.target.value;
                        update((list) => list.map((p) => (p.id === place.id ? { ...p, name } : p)));
                      }}
                      className="field"
                    />
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      className="btn-icon"
                      data-move={`${place.id}-up`}
                      disabled={i === 0}
                      aria-label={t("moveUp", { name: display })}
                      onClick={(e) => move(i, i - 1, e.detail === 0)}
                    >
                      <ArrowUp aria-hidden size={18} strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      data-move={`${place.id}-down`}
                      disabled={i === places.length - 1}
                      aria-label={t("moveDown", { name: display })}
                      onClick={(e) => move(i, i + 1, e.detail === 0)}
                    >
                      <ArrowDown aria-hidden size={18} strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      disabled={places.length <= 2}
                      aria-label={t("remove", { name: display })}
                      onClick={() => remove(i)}
                    >
                      <X aria-hidden size={18} strokeWidth={2} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" className="btn btn-secondary" onClick={addStop} disabled={stops >= MAX_STOPS}>
              <Plus aria-hidden size={20} strokeWidth={2} />
              {t("addStop")}
            </button>
            <button type="button" className="btn btn-secondary" onClick={find} disabled={state.status === "loading"}>
              <MapPin aria-hidden size={20} strokeWidth={2} />
              {state.status === "loading" ? t("finding") : t("find")}
            </button>
            <span className="t-body-sm text-ink-muted">{t("maxStops", { max: MAX_STOPS })}</span>
          </div>
          {needPlaces && <FieldError id={`${errorId}-places`}>{t("needPlaces")}</FieldError>}

          {/* Below 1024px the map sits under the route fields; above, the calculator shows it over the result. */}
          <div className="md:hidden">
            <RouteMap state={state} setState={setState} />
          </div>
          <FieldError id={errorId}>{distanceError}</FieldError>
        </>
      )}
    </div>
  );
}

/** Sample map and route strip, with loading and error states. */
export function RouteMap({ state, setState }: { state: RouteState; setState: (update: (s: RouteState) => RouteState) => void }) {
  const t = useTranslations("route");
  const ts = useTranslations("sample");
  const format = useFormatter();
  return (
    <div className="border-2 border-ink">
      <div
        className="relative flex aspect-[16/9] items-center justify-center p-4 text-center md:aspect-[21/9]"
        style={{
          backgroundColor: "var(--color-slat)",
          backgroundImage:
            "repeating-linear-gradient(135deg, transparent 0 22px, color-mix(in srgb, var(--color-ink) 7%, transparent) 22px 24px)",
        }}
      >
        <span className="sample-tag absolute left-3 top-3">{ts("tag")}</span>
        <p className="t-body-sm max-w-[40ch] bg-board px-3 py-2 border-2 border-ink">
          <span className="t-label block">{ts("map")}</span>
          {ts("mapNote")}
        </p>
      </div>
      <div className="border-t-2 border-ink p-3">
        {state.status === "loading" ? (
          <Loader label={t("finding")} />
        ) : state.status === "error" ? (
          <WarningPlate
            action={
              <button type="button" className="btn btn-secondary" onClick={() => setState((s) => ({ ...s, mode: "manual" }))}>
                {t("useManual")}
              </button>
            }
          >
            {t("mapsError")}
          </WarningPlate>
        ) : state.route ? (
          <div className="space-y-3">
            <RouteStrip
              places={[state.route.legs[0]?.from ?? "", ...state.route.legs.map((leg) => leg.to)]}
              legs={state.route.legs.map((leg) => ({ label: `${format.number(leg.distanceKm)} ${t("kmUnit")}` }))}
              drawKey={state.route.legs.map((l) => l.from + l.to).join("|")}
            />
            <p className="flex flex-wrap items-baseline justify-between gap-2 border-t-2 border-ink pt-2">
              <span className="t-label">{t("total")}</span>
              <span className="num t-title">
                {format.number(state.route.totalKm)} {t("kmUnit")} <span className="sample-tag ml-1">{ts("tag")}</span>
              </span>
            </p>
            <SampleNote tag={ts("tag")}>{ts("route")}</SampleNote>
          </div>
        ) : (
          <p className="t-body-sm text-ink-muted">{t("empty")}</p>
        )}
      </div>
    </div>
  );
}
