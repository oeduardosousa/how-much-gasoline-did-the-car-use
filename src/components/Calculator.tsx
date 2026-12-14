"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Calculator as CalcIcon, Sparkles } from "lucide-react";
import type { Car } from "@/lib/cars/schema";
import { KM_PER_LITRE_HARD } from "@/lib/cars/schema";
import { LIMITS, type Traffic } from "@/lib/estimate/estimate";
import { computeTrip, parseLocaleNumber, relocalizeNumber, thousandsMark, type Fuel, type KmlByFuel, type Prices, type TripConditions } from "@/lib/trip/compute";
import { DESCRIPTION_MAX, extractResultSchema, type ExtractErrorCode, type ExtractResult } from "@/lib/trip/extract";
import { routeResultSchema, type RouteErrorCode } from "@/lib/maps/route";
import { CarPicker } from "./CarPicker";
import { CompareCars } from "./CompareCars";
import { DescribeResult } from "./DescribeResult";
import { FillUpHelper } from "./FillUpHelper";
import { FieldError, NumberField, Segmented, StepHeading, WarningPlate } from "./fields";
import { useHistory } from "./HistoryProvider";
import { Loader } from "./Loader";
import { carLabel, Nameplate } from "./Nameplate";
import { ResultPanel, type Snapshot } from "./ResultPanel";
import { RouteMap, RouteStep, type RouteState } from "./RouteStep";
import { useCarried } from "./useCarried";
import { useSoftSticky } from "./useSoftSticky";

/** A little over the server timeout, so the server answers first. */
const ROUTE_CLIENT_TIMEOUT_MS = 10_000;
const EXTRACT_CLIENT_TIMEOUT_MS = 18_000;

type DescribeStatus = "idle" | "loading" | "error" | "rate-limited" | "done" | "not-trip" | "empty" | "long";

type CarChoice = { kind: "none" } | { kind: "catalogue"; car: Car } | { kind: "manual"; gasoline: string; ethanol: string; measure?: boolean };

type Details = {
  cityUnknown: boolean;
  cityPct: number;
  traffic: Traffic;
  ac: boolean;
  loadKg: string;
  /** Assumptions still behind the current values; editing a value drops its own. */
  cityAssumed?: "mostly-highway" | "mostly-city";
  loadAssumed?: "adult-weight";
  /** Some values came from the description: the form says so until the user calculates. */
  fromAi: boolean;
};

type Errors = Partial<Record<"car" | "kml" | "distance" | "load" | "priceGasoline" | "priceEthanol", string>>;

const FIELD_FOR_ERROR: Record<keyof Errors, string> = {
  car: "car-search",
  kml: "manual-gasoline",
  distance: "distance-target",
  load: "extra-load",
  priceGasoline: "price-gasoline",
  priceEthanol: "price-ethanol",
};

export function Calculator({ coverage, intro }: { coverage: { min: number; max: number }; intro: ReactNode }) {
  const t = useTranslations();
  const locale = useLocale();
  const history = useHistory();

  const [car, setCar] = useState<CarChoice>({ kind: "none" });
  const [fuel, setFuel] = useState<Fuel>("gasoline");
  const [route, setRoute] = useState<RouteState>(() => ({
    mode: "route",
    places: [
      { id: "origin", name: "" },
      { id: "destination", name: "" },
    ],
    manualKm: "",
    status: "idle",
    route: null,
  }));
  const [description, setDescription] = useState("");
  const [describeStatus, setDescribeStatus] = useState<DescribeStatus>("idle");
  const [extracted, setExtracted] = useState<ExtractResult | null>(null);
  const [details, setDetails] = useState<Details>({
    cityUnknown: true,
    cityPct: 55,
    traffic: "normal",
    ac: false,
    loadKg: "0",
    fromAi: false,
  });
  const [prices, setPrices] = useState({ gasoline: "", ethanol: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [snapshotKey, setSnapshotKey] = useState("");
  const [saved, setSaved] = useState(false);
  const thousands = thousandsMark(locale);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const asideRef = useRef<HTMLDivElement>(null);
  const carRef = useRef<HTMLElement>(null);
  // Choosing or changing the car removes the control that had focus.
  const carFocus = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const describeAbort = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      describeAbort.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (carFocus.current) carRef.current?.querySelector<HTMLElement>(carFocus.current)?.focus();
    carFocus.current = null;
  }, [car.kind]);

  useCarried(
    "calculator",
    { locale, manualRoute: t("history.manualRoute"), car, fuel, route, description, describeStatus, extracted, details, prices, snapshot, snapshotKey, saved },
    (from) => {
      const number = (raw: string, grouped = false) => relocalizeNumber(raw, from.locale, locale, grouped);
      setCar(
        from.car.kind === "manual"
          ? { ...from.car, gasoline: number(from.car.gasoline), ethanol: number(from.car.ethanol) }
          : from.car,
      );
      setFuel(from.fuel);
      // A request in flight was cancelled when its page was left.
      setRoute({ ...from.route, manualKm: number(from.route.manualKm, true), status: from.route.status === "loading" ? "idle" : from.route.status });
      setDescription(from.description);
      setDescribeStatus(from.describeStatus === "loading" ? "idle" : from.describeStatus);
      setExtracted(from.extracted);
      setDetails({ ...from.details, loadKg: number(from.details.loadKg, true) });
      setPrices({ gasoline: number(from.prices.gasoline), ethanol: number(from.prices.ethanol) });
      // Messages are in the other language; Calculate raises them again.
      setErrors({});
      const s = from.snapshot;
      setSnapshot(
        s && {
          ...s,
          carName: s.car ? s.carName : t("car.manualName"),
          routeLabel: s.routeLabel === from.manualRoute ? t("history.manualRoute") : s.routeLabel,
        },
      );
      setSnapshotKey(from.snapshotKey);
      setSaved(from.saved);
    },
  );

  const kml: KmlByFuel | null = useMemo(() => {
    if (car.kind === "catalogue") return car.car.kmPerLitre;
    if (car.kind === "manual") {
      const pair = (raw: string) => {
        const v = parseLocaleNumber(raw);
        return v !== null && v >= KM_PER_LITRE_HARD.min && v <= KM_PER_LITRE_HARD.max ? { city: v, highway: v } : null;
      };
      return { gasoline: pair(car.gasoline), ethanol: pair(car.ethanol) };
    }
    return null;
  }, [car]);

  const fuels = (["gasoline", "ethanol"] as const).filter((f) => kml?.[f]);
  const activeFuel: Fuel = fuels.includes(fuel) ? fuel : (fuels[0] ?? "gasoline");

  const distanceKm =
    route.mode === "manual" ? parseLocaleNumber(route.manualKm, thousands) : route.route && route.status === "done" ? route.route.totalKm : null;

  // Compares parsed values, so reformatting a field on blur ("4.19" → "4,19") is not a change.
  const inputsKey = JSON.stringify({
    car: car.kind === "catalogue" ? car.car.id : car.kind,
    kml,
    activeFuel,
    distanceKm,
    mode: route.mode,
    city: details.cityUnknown ? null : details.cityPct,
    traffic: details.traffic,
    ac: details.ac,
    load: parseLocaleNumber(details.loadKg || "0", thousands),
    assumed: [details.cityAssumed, details.loadAssumed],
    prices: [parseLocaleNumber(prices.gasoline), parseLocaleNumber(prices.ethanol)],
  });

  function pickCar(next: Car) {
    carFocus.current = "[data-change-car]";
    setCar({ kind: "catalogue", car: next });
    setFuel(next.kmPerLitre.gasoline ? "gasoline" : "ethanol");
    setErrors((e) => ({ ...e, car: undefined }));
  }

  async function findRoute() {
    const places = route.places
      .map((p) => ({ text: p.name.trim(), at: p.at }))
      .filter((p) => p.text);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRoute((s) => ({ ...s, status: "loading", route: null, error: undefined }));
    try {
      const response = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ places, locale }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(ROUTE_CLIENT_TIMEOUT_MS)]),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const code = (body as { error?: RouteErrorCode } | null)?.error;
        setRoute((s) => ({ ...s, status: "error", error: code ?? "unavailable" }));
        return;
      }
      const parsed = routeResultSchema.safeParse(body);
      if (!parsed.success) {
        setRoute((s) => ({ ...s, status: "error", error: "unavailable" }));
        return;
      }
      setRoute((s) => ({ ...s, status: "done", route: { ...parsed.data, labels: places.map((p) => p.text) } }));
      setErrors((e) => ({ ...e, distance: undefined }));
    } catch {
      if (!controller.signal.aborted) setRoute((s) => ({ ...s, status: "error", error: "unavailable" }));
    }
  }

  async function readDescription() {
    const text = description.trim();
    if (!text) return setDescribeStatus("empty");
    if (description.length > DESCRIPTION_MAX) return setDescribeStatus("long");
    describeAbort.current?.abort();
    const controller = new AbortController();
    describeAbort.current = controller;
    setDescribeStatus("loading");
    setExtracted(null);
    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text, locale }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(EXTRACT_CLIENT_TIMEOUT_MS)]),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const code = (body as { error?: ExtractErrorCode } | null)?.error;
        return setDescribeStatus(code === "rate-limited" ? "rate-limited" : "error");
      }
      const parsed = extractResultSchema.safeParse(body);
      if (!parsed.success) return setDescribeStatus("error");
      const found = parsed.data;
      setExtracted(found);
      if (found.status === "not-trip") return setDescribeStatus("not-trip");
      // Only stated values are applied. Anything missing or contradictory keeps the
      // form's current value and is listed as a question in DescribeResult.
      const f = found.fields;
      setDetails((d) => ({
        cityUnknown: f.cityShare === null ? d.cityUnknown : false,
        cityPct: f.cityShare === null ? d.cityPct : Math.round(f.cityShare * 100),
        traffic: f.traffic ?? d.traffic,
        ac: f.airConditioning ?? d.ac,
        loadKg: f.extraLoadKg === null ? d.loadKg : String(f.extraLoadKg),
        cityAssumed: f.cityShare === null ? d.cityAssumed : found.assumed.find((a) => a !== "adult-weight"),
        loadAssumed: f.extraLoadKg === null ? d.loadAssumed : found.assumed.find((a) => a === "adult-weight"),
        fromAi: Object.values(f).some((v) => v !== null),
      }));
      setDescribeStatus("done");
    } catch {
      if (!controller.signal.aborted) setDescribeStatus("error");
    }
  }

  function validate(): Errors {
    const next: Errors = {};
    if (car.kind === "none") next.car = t("errors.carMissing");
    if (car.kind === "manual" && fuels.length === 0) {
      next.kml = t("errors.kmlInvalid", { min: KM_PER_LITRE_HARD.min, max: KM_PER_LITRE_HARD.max });
    }
    if (distanceKm === null) next.distance = t("errors.distanceMissing");
    else if (!(distanceKm >= 1 && distanceKm <= LIMITS.maxDistanceKm)) next.distance = t("errors.distanceInvalid", { max: LIMITS.maxDistanceKm });
    const load = parseLocaleNumber(details.loadKg || "0", thousands);
    if (load === null || load < 0 || load > LIMITS.maxExtraLoadKg) next.load = t("errors.loadInvalid", { max: LIMITS.maxExtraLoadKg });
    for (const f of ["gasoline", "ethanol"] as const) {
      const raw = prices[f].trim();
      if (!raw) continue;
      const v = parseLocaleNumber(raw);
      if (v === null || v <= 0 || v > 100) next[f === "gasoline" ? "priceGasoline" : "priceEthanol"] = t("errors.priceInvalid");
    }
    return next;
  }

  function calculate() {
    const next = validate();
    setErrors(next);
    const first = (Object.keys(FIELD_FOR_ERROR) as (keyof Errors)[]).find((k) => next[k]);
    if (first) {
      const target = document.getElementById(FIELD_FOR_ERROR[first]);
      target?.focus();
      target?.scrollIntoView({ block: "center", behavior: "auto" });
      return;
    }
    if (!kml || distanceKm === null) return;
    const conditions: TripConditions = {
      distanceKm,
      cityShare: details.cityUnknown ? undefined : details.cityPct / 100,
      traffic: details.traffic,
      airConditioning: details.ac,
      extraLoadKg: parseLocaleNumber(details.loadKg || "0", thousands) ?? 0,
    };
    const parsedPrices: Prices = {
      gasoline: prices.gasoline.trim() ? parseLocaleNumber(prices.gasoline) : null,
      ethanol: prices.ethanol.trim() ? parseLocaleNumber(prices.ethanol) : null,
    };
    const result = computeTrip(conditions, kml, activeFuel, parsedPrices);
    const places = route.places.map((p) => p.name.trim()).filter(Boolean);
    setSnapshot({
      id: `${Date.now()}`,
      result,
      distanceKm,
      kmlSource: car.kind === "catalogue" ? "inmetro" : "manual",
      kml,
      car: car.kind === "catalogue" ? car.car : null,
      carName: car.kind === "catalogue" ? carLabel(car.car) : t("car.manualName"),
      routeLabel: route.mode === "route" ? places.join(" → ") : t("history.manualRoute"),
      conditions,
      assumed: [
        details.cityUnknown ? undefined : details.cityAssumed,
        conditions.extraLoadKg ? details.loadAssumed : undefined,
      ].filter((a) => a !== undefined),
      prices: parsedPrices,
      fuel: activeFuel,
    });
    setSnapshotKey(inputsKey);
    setSaved(false);
    // On narrow screens the result is below the form; on wide ones it sits at
    // the top of the right column, far above the button. Go to it either way.
    const heading = resultHeading.current;
    if (!heading) return;
    const { top, bottom } = heading.getBoundingClientRect();
    if (window.matchMedia("(max-width: 1023px)").matches || top < 0 || bottom > window.innerHeight) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      heading.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      heading.focus({ preventScroll: true });
    }
  }

  function save() {
    if (!snapshot) return;
    const main = snapshot.result.main;
    history.add({
      id: snapshot.id,
      savedAt: new Date().toISOString(),
      car: snapshot.carName,
      route: snapshot.routeLabel,
      distanceKm: snapshot.distanceKm,
      // Kept in the stored entry so trips saved with the old sample route keep their tag.
      sampleDistance: false,
      fuel: main.fuel,
      litres: main.estimate.litres,
      cost: main.cost ? main.cost.likely : null,
    });
    setSaved(true);
  }

  const errorCount = Object.values(errors).filter(Boolean).length;
  useSoftSticky(asideRef, !snapshot);

  return (
    <>
      <div id="calculator" className="mx-auto grid max-w-[1280px] gap-x-8 gap-y-10 px-4 pb-16 sm:px-6 md:grid-cols-12 md:pb-24 pt-6 md:pt-8">
        {/* The question spans the full width; the form and the live aside share the row below. */}
        <div className="md:col-span-12">{intro}</div>
        <div className="md:col-span-7">
        <form
          className="space-y-14 md:space-y-16"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            calculate();
          }}
        >
          {/* 1. Car */}
          <section ref={carRef} aria-labelledby="step-car" className="space-y-4">
            <StepHeading n={1} id="step-car">
              {t("steps.car")}
            </StepHeading>
            {car.kind === "catalogue" ? (
              <div className="space-y-3">
                <Nameplate car={car.car} />
                <button
                  type="button"
                  className="btn-quiet"
                  data-change-car
                  onClick={() => {
                    carFocus.current = "#car-search";
                    setCar({ kind: "none" });
                  }}
                >
                  {t("car.change")}
                </button>
              </div>
            ) : car.kind === "manual" ? (
              <fieldset className="space-y-4 border-2 border-ink p-4">
                <legend className="t-label px-1">{t("car.manualTitle")}</legend>
                <p className="t-body-sm text-ink-muted">{t("car.manualHint")}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <NumberField
                    id="manual-gasoline"
                    label={<span className="text-gasoline">{t("car.manualGasoline")}</span>}
                    unit={t("car.kmlUnit")}
                    decimals={1}
                    value={car.gasoline}
                    onChange={(v) => setCar({ ...car, gasoline: v })}
                    error={errors.kml}
                  />
                  <NumberField
                    id="manual-ethanol"
                    label={<span className="text-ethanol">{t("car.manualEthanol")}</span>}
                    unit={t("car.kmlUnit")}
                    decimals={1}
                    value={car.ethanol}
                    onChange={(v) => setCar({ ...car, ethanol: v })}
                  />
                </div>
                <FillUpHelper
                  defaultOpen={car.measure}
                  onUse={(filled, value) => {
                    setCar({ ...car, [filled]: value });
                    setFuel(filled);
                    setErrors((e) => ({ ...e, kml: undefined }));
                    document.getElementById(`manual-${filled}`)?.focus();
                  }}
                />
                <button
                  type="button"
                  className="btn-quiet"
                  onClick={() => {
                    carFocus.current = "#car-search";
                    setCar({ kind: "none" });
                  }}
                >
                  {t("car.useCatalogue")}
                </button>
              </fieldset>
            ) : (
              <>
                <CarPicker
                  onPick={pickCar}
                  onMeasure={() => setCar({ kind: "manual", gasoline: "", ethanol: "", measure: true })}
                  inputId="car-search"
                  invalid={!!errors.car}
                  describedBy={errors.car ? "car-error" : undefined}
                />
                <FieldError id="car-error">{errors.car}</FieldError>
                <p className="t-body-sm text-ink-muted">{t("car.coverage", { min: coverage.min, max: coverage.max })}</p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    carFocus.current = "#manual-gasoline";
                    setCar({ kind: "manual", gasoline: "", ethanol: "" });
                  }}
                >
                  {t("car.manualButton")}
                </button>
              </>
            )}
            {fuels.length > 1 && (
              <Segmented
                legend={t("car.fuelInTank")}
                name="fuel"
                value={activeFuel}
                onChange={setFuel}
                options={[
                  { value: "gasoline", label: t("fuel.gasoline") },
                  { value: "ethanol", label: t("fuel.ethanol") },
                ]}
              />
            )}
          </section>

          {/* 2. Route */}
          <section aria-labelledby="step-route" className="space-y-4">
            <StepHeading n={2} id="step-route">
              {t("steps.route")}
            </StepHeading>
            <span id="distance-target" tabIndex={-1} />
            <RouteStep state={route} setState={setRoute} onFind={findRoute} distanceError={errors.distance} errorId="distance-error" />
          </section>

          {/* 3. Describe */}
          <section aria-labelledby="step-describe" className="space-y-4">
            <StepHeading n={3} id="step-describe" hint={t("describe.optional")}>
              {t("steps.describe")}
            </StepHeading>
            <div>
              <label htmlFor="trip-description" className="t-label block mb-2">
                {t("describe.label")}
              </label>
              <textarea
                id="trip-description"
                rows={4}
                maxLength={DESCRIPTION_MAX}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (describeStatus === "empty" || describeStatus === "long") setDescribeStatus("idle");
                }}
                placeholder={t("describe.placeholder")}
                aria-describedby="describe-count describe-error"
                aria-invalid={describeStatus === "empty" || describeStatus === "long" || undefined}
                className="field block min-h-32 resize-y"
              />
              <FieldError id="describe-error">
                {describeStatus === "empty" ? t("describe.empty") : describeStatus === "long" ? t("describe.tooLong", { max: DESCRIPTION_MAX }) : null}
              </FieldError>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className="btn btn-secondary" onClick={readDescription} disabled={describeStatus === "loading"}>
                <Sparkles aria-hidden size={20} strokeWidth={2} />
                {describeStatus === "loading" ? t("describe.reading") : t("describe.read")}
              </button>
              {describeStatus === "loading" && <Loader label={t("describe.reading")} hideLabel />}
              <p id="describe-count" className="num ml-auto t-body-sm text-ink-muted">
                {t("describe.count", { count: description.length, max: DESCRIPTION_MAX })}
              </p>
            </div>
            {(describeStatus === "error" || describeStatus === "rate-limited" || describeStatus === "not-trip") && (
              <WarningPlate
                action={
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => detailsRef.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus()}
                  >
                    {t("describe.fillManually")}
                  </button>
                }
              >
                {describeStatus === "rate-limited" ? t("describe.rateLimited") : describeStatus === "not-trip" ? t("describe.notTrip") : t("describe.error")}
              </WarningPlate>
            )}
            <div aria-live="polite">{describeStatus === "done" && extracted && <DescribeResult result={extracted} />}</div>
          </section>

          {/* 4–7. Trip conditions: one question per step. */}
          <div ref={detailsRef} className="space-y-14 md:space-y-16" aria-busy={describeStatus === "loading"}>
            {details.fromAi && <p className="t-body-sm border-l-4 border-ink pl-3">{t("details.fromAi")}</p>}

            <section aria-labelledby="step-city" className="space-y-4">
              <StepHeading n={4} id="step-city">
                {t("steps.cityShare")}
              </StepHeading>
              <div>
                <label htmlFor="city-share" className="sr-only">
                  {t("details.cityShare")}
                </label>
                <div className={details.cityUnknown ? "opacity-50" : ""}>
                  <span className="t-data block" aria-hidden="true">
                    {t("details.cityShareValue", { city: details.cityPct, highway: 100 - details.cityPct })}
                  </span>
                  <input
                    id="city-share"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={details.cityPct}
                    disabled={details.cityUnknown}
                    aria-valuetext={t("details.cityShareValue", { city: details.cityPct, highway: 100 - details.cityPct })}
                    onChange={(e) => setDetails({ ...details, cityPct: Number(e.target.value), cityAssumed: undefined })}
                    className="h-11 w-full accent-[var(--color-ink)]"
                  />
                </div>
                <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3">
                  <input
                    id="city-unknown"
                    type="checkbox"
                    checked={details.cityUnknown}
                    onChange={(e) => setDetails({ ...details, cityUnknown: e.target.checked })}
                    className="h-5 w-5 accent-[var(--color-ink)]"
                  />
                  <span>{t("details.cityShareUnknown")}</span>
                </label>
              </div>
            </section>

            <section aria-labelledby="step-traffic" className="space-y-4">
              <StepHeading n={5} id="step-traffic">
                {t("steps.traffic")}
              </StepHeading>
              <Segmented
                legend={t("details.traffic")}
                hideLegend
                name="traffic"
                value={details.traffic}
                onChange={(traffic) => setDetails({ ...details, traffic })}
                options={[
                  { value: "light", label: t("details.trafficLight") },
                  { value: "normal", label: t("details.trafficNormal") },
                  { value: "heavy", label: t("details.trafficHeavy") },
                ]}
              />
            </section>

            <section aria-labelledby="step-ac" className="space-y-4">
              <StepHeading n={6} id="step-ac">
                {t("steps.ac")}
              </StepHeading>
              <Segmented
                legend={t("details.ac")}
                hideLegend
                name="ac"
                value={details.ac ? "on" : "off"}
                onChange={(v) => setDetails({ ...details, ac: v === "on" })}
                options={[
                  { value: "off", label: t("details.acOff") },
                  { value: "on", label: t("details.acOn") },
                ]}
              />
            </section>

            <section aria-labelledby="step-load" className="space-y-4">
              <StepHeading n={7} id="step-load" hint={t("details.loadHint")}>
                {t("steps.load")}
              </StepHeading>
              <NumberField
                id="extra-load"
                label={t("details.load")}
                labelClass="sr-only"
                unit={t("details.kgUnit")}
                inputMode="numeric"
                grouped
                decimals={0}
                value={details.loadKg}
                onChange={(loadKg) => setDetails({ ...details, loadKg, loadAssumed: undefined })}
                error={errors.load}
              />
            </section>
          </div>

          {/* 8. Prices */}
          <section aria-labelledby="step-prices" className="space-y-6">
            <StepHeading n={8} id="step-prices" hint={`${t("prices.intro")} ${t("prices.optional")}`}>
              {t("steps.prices")}
            </StepHeading>
            <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
              <NumberField
                id="price-gasoline"
                label={<span className="text-gasoline">{t("prices.gasoline")}</span>}
                unit={t("prices.unit")}
                value={prices.gasoline}
                onChange={(gasoline) => setPrices((p) => ({ ...p, gasoline }))}
                error={errors.priceGasoline}
              />
              <NumberField
                id="price-ethanol"
                label={<span className="text-ethanol">{t("prices.ethanol")}</span>}
                unit={t("prices.unit")}
                value={prices.ethanol}
                onChange={(ethanol) => setPrices((p) => ({ ...p, ethanol }))}
                error={errors.priceEthanol}
              />
            </div>
          </section>

          <div className="space-y-3 border-t-2 border-ink pt-8">
            {errorCount > 0 && (
              <p className="t-body-sm text-error" role="alert">
                {t("errors.fixBelow", { count: errorCount })}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full sm:w-auto">
              <CalcIcon aria-hidden size={24} strokeWidth={2} />
              {t("actions.calculate")}
            </button>
          </div>
        </form>
        </div>

        {/* Pinned in the middle of the screen while short (map + idle board) so the right side never sits empty; a full result is taller than the screen, so it scrolls normally. */}
        <div ref={asideRef} className={`space-y-6 md:col-span-5 ${snapshot ? "" : "soft-sticky md:sticky md:top-6 md:self-start"}`}>
          {route.mode === "route" && (
            <div className="hidden md:block">
              <RouteMap state={route} setState={setRoute} placement="aside" />
            </div>
          )}
          <ResultPanel
            ref={resultHeading}
            snapshot={snapshot}
            stale={!!snapshot && snapshotKey !== inputsKey}
            onSave={save}
            saved={saved}
          />
        </div>
      </div>

      <div className="border-t-2 border-ink">
        <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 md:py-24">
          <CompareCars snapshot={snapshot} />
        </div>
      </div>
    </>
  );
}
