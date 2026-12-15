"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { Car } from "@/lib/cars/schema";
import { KM_PER_LITRE_HARD } from "@/lib/cars/schema";
import { DEFAULT_CITY_SHARE, LIMITS, type Traffic } from "@/lib/estimate/estimate";
import { computeTrip, parseLocaleNumber, relocalizeNumber, thousandsMark, type Fuel, type KmlByFuel, type Prices, type TripConditions } from "@/lib/trip/compute";
import { DESCRIPTION_MAX, extractResultSchema, type ExtractErrorCode, type ExtractResult } from "@/lib/trip/extract";
import { routeResultSchema, type RouteErrorCode } from "@/lib/maps/route";
import { litreTicks } from "@/lib/trip/ticks";
import { Answer, useFigures, type Snapshot } from "./Answer";
import { CarSheet, carLabel } from "./CarInfo";
import { CarPicker } from "./CarPicker";
import { CompareCars } from "./CompareCars";
import { DescribeResult } from "./DescribeResult";
import { FillUpHelper } from "./FillUpHelper";
import { FieldError, Notice, NumberField, Segmented } from "./fields";
import { useHistory } from "./HistoryProvider";
import { Loader } from "./Loader";
import { shortPlace, type MapTicks } from "./RouteMapView";
import { RouteStep, type RouteState } from "./RouteStep";
import { TripStrip } from "./TripStrip";
import { useCarried } from "./useCarried";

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

export function Calculator({ coverage }: { coverage: { min: number; max: number } }) {
  const t = useTranslations();
  const locale = useLocale();
  const format = useFormatter();
  const fig = useFigures();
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
      const id = first === "distance" && route.mode === "manual" ? "distance-km" : FIELD_FOR_ERROR[first];
      const target = document.getElementById(id);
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
      routeLabel: route.mode === "route" ? places.map(shortPlace).join(" → ") : t("history.manualRoute"),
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
    // The answer renders under the button; move to it once it is in the page.
    requestAnimationFrame(() => {
      const heading = resultHeading.current;
      if (!heading) return;
      heading.focus({ preventScroll: true });
      const { top, bottom } = heading.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight - 160) heading.scrollIntoView({ block: "start", behavior: "auto" });
    });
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
  const stale = !!snapshot && snapshotKey !== inputsKey;

  // The trip title: the places once both ends are named, or the typed distance.
  const named = route.places.map((p) => shortPlace(p.name));
  const from = named[0];
  const to = named[named.length - 1];
  const via = named.slice(1, -1).filter(Boolean);
  const manualValid = route.mode === "manual" && distanceKm !== null && distanceKm >= 1 && distanceKm <= LIMITS.maxDistanceKm;
  const title =
    route.mode === "route" && from && to
      ? via.length
        ? t("trip.titleVia", { from, to, via: format.list(via, { type: "conjunction" }) })
        : t("trip.titleRoute", { from, to })
      : manualValid
        ? t("trip.titleKm", { km: fig.km(distanceKm) })
        : t("trip.title");

  const kmLabel = (km: number) => `${fig.km(km)} ${t("route.kmUnit")}`;
  const found = route.mode === "route" && route.status === "done" ? route.route : null;
  const ticks: MapTicks | null = useMemo(() => {
    if (!snapshot || stale) return null;
    const marks = litreTicks(snapshot.result.main.estimate.litres.likely);
    return {
      key: snapshot.id,
      marks: marks.map((m, i) => ({ label: `${m.litres} ${t("result.unitL")}`, at: m.at, minor: marks.length > 4 && i % 2 === 0 })),
    };
  }, [snapshot, stale, t]);

  const shownCity = details.cityUnknown ? Math.round(DEFAULT_CITY_SHARE * 100) : details.cityPct;
  const arrived =
    snapshot && !stale
      ? found && to
        ? t("parts.arrived", { place: to, km: fig.km(snapshot.distanceKm) })
        : t("parts.arrivedKm", { km: fig.km(snapshot.distanceKm) })
      : null;

  return (
    <div id="calculator" tabIndex={-1} className="wrap outline-none">
      <h1 className="trip-title mt-4 mb-5 sm:mt-6">{title}</h1>
      <TripStrip route={route} manualKm={manualValid ? kmLabel(distanceKm) : null} kmLabel={kmLabel} ticks={ticks} />

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          calculate();
        }}
      >
        <RouteStep
          state={route}
          setState={setRoute}
          onFind={findRoute}
          total={found ? kmLabel(found.totalKm) : null}
          distanceError={errors.distance}
          errorId="distance-error"
        />

        <div className="legs">
          {/* Before leaving: the car and the fuel in the tank. */}
          <section ref={carRef} aria-labelledby="part-start" className="part">
            <h2 id="part-start" className="h-part">
              {t("parts.start")}
              <span className="h-part-sub">{t("parts.startSub")}</span>
            </h2>
            <div className="group">
              {car.kind === "catalogue" ? (
                <CarSheet car={car.car}>
                  {" "}
                  <button
                    type="button"
                    className="link"
                    data-change-car
                    onClick={() => {
                      carFocus.current = "#car-search";
                      setCar({ kind: "none" });
                    }}
                  >
                    {t("car.change")}
                  </button>
                </CarSheet>
              ) : car.kind === "manual" ? (
                <fieldset className="min-w-0">
                  <legend className="car-name">{t("car.manualTitle")}</legend>
                  <p className="small muted mt-1">{t("car.manualHint")}</p>
                  <div className="mt-4 grid gap-4 min-[30rem]:grid-cols-2 lg:grid-cols-1 min-[90rem]:grid-cols-2">
                    <NumberField
                      id="manual-gasoline"
                      label={t("car.manualGasoline")}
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
                  <div className="mt-3">
                    <FillUpHelper
                      defaultOpen={car.measure}
                      onUse={(filled, value) => {
                        setCar({ ...car, [filled]: value });
                        setFuel(filled);
                        setErrors((e) => ({ ...e, kml: undefined }));
                        document.getElementById(`manual-${filled}`)?.focus();
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="link action"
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
                  <p className="src mt-3">
                    {t("car.coverage", { min: coverage.min, max: coverage.max })}{" "}
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        carFocus.current = "#manual-gasoline";
                        setCar({ kind: "manual", gasoline: "", ethanol: "" });
                      }}
                    >
                      {t("car.manualButton")}
                    </button>
                  </p>
                </>
              )}
            </div>
            {fuels.length > 1 && (
              <div className="group">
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
              </div>
            )}
          </section>

          {/* On the way: what the road and the trip will be like. */}
          <section aria-labelledby="part-way" className="part is-way">
            <h2 id="part-way" className="h-part">
              {t("parts.way")}
              <span className="h-part-sub">{t("parts.waySub")}</span>
            </h2>
            <div className="group">
              <label htmlFor="trip-description" className="label">
                {t("describe.label")}
              </label>
              <textarea
                id="trip-description"
                rows={3}
                maxLength={DESCRIPTION_MAX}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (describeStatus === "empty" || describeStatus === "long") setDescribeStatus("idle");
                }}
                placeholder={t("describe.placeholder")}
                aria-describedby="describe-note describe-count describe-error"
                aria-invalid={describeStatus === "empty" || describeStatus === "long" || undefined}
                className="field"
              />
              <FieldError id="describe-error">
                {describeStatus === "empty" ? t("describe.empty") : describeStatus === "long" ? t("describe.tooLong", { max: DESCRIPTION_MAX }) : null}
              </FieldError>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="button" className="btn" onClick={readDescription} disabled={describeStatus === "loading"}>
                  {describeStatus === "loading" ? t("describe.reading") : t("describe.read")}
                </button>
                {describeStatus === "loading" && <Loader label={t("describe.reading")} hideLabel />}
                <p id="describe-count" className="src num ml-auto">
                  {t("describe.count", { count: description.length, max: DESCRIPTION_MAX })}
                </p>
              </div>
              <p id="describe-note" className="src mt-2">
                {t("describe.notice")}
              </p>
              {(describeStatus === "error" || describeStatus === "rate-limited" || describeStatus === "not-trip") && (
                <Notice
                  action={
                    <button
                      type="button"
                      className="link action"
                      onClick={() => detailsRef.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus()}
                    >
                      {t("describe.fillManually")}
                    </button>
                  }
                >
                  {describeStatus === "rate-limited" ? t("describe.rateLimited") : describeStatus === "not-trip" ? t("describe.notTrip") : t("describe.error")}
                </Notice>
              )}
              <div aria-live="polite">{describeStatus === "done" && extracted && <DescribeResult result={extracted} />}</div>
            </div>

            <div ref={detailsRef} aria-busy={describeStatus === "loading"}>
              {details.fromAi && <p className="small mt-5 border-l-4 border-note pl-3">{t("details.fromAi")}</p>}

              <fieldset className="group min-w-0">
                <legend className="label">{t("details.cityShare")}</legend>
                <label htmlFor="city-share" className="sr-only">
                  {t("details.cityShare")}
                </label>
                <input
                  id="city-share"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={shownCity}
                  disabled={details.cityUnknown}
                  aria-valuetext={t("details.cityShareValue", { city: shownCity, highway: 100 - shownCity })}
                  onChange={(e) => setDetails({ ...details, cityPct: Number(e.target.value), cityAssumed: undefined })}
                  className="split"
                  style={{ "--v": `${shownCity}%` } as CSSProperties}
                />
                <div className="split-labels num" aria-hidden="true">
                  <span>{t("details.city", { city: shownCity })}</span>
                  <span>{t("details.highway", { highway: 100 - shownCity })}</span>
                </div>
                <label className="check">
                  <input
                    id="city-unknown"
                    type="checkbox"
                    checked={details.cityUnknown}
                    onChange={(e) => setDetails({ ...details, cityUnknown: e.target.checked })}
                  />
                  <span>{t("details.cityShareUnknown")}</span>
                </label>
                {details.cityUnknown ? (
                  <p className="src">{t("details.cityDefault")}</p>
                ) : (
                  details.cityAssumed && <p className="assumed">{t(`factors.${details.cityAssumed}`)}</p>
                )}
              </fieldset>

              <div className="group space-y-5">
                <Segmented
                  legend={t("details.traffic")}
                  name="traffic"
                  value={details.traffic}
                  onChange={(traffic) => setDetails({ ...details, traffic })}
                  options={[
                    { value: "light", label: t("details.trafficLight") },
                    { value: "normal", label: t("details.trafficNormal") },
                    { value: "heavy", label: t("details.trafficHeavy") },
                  ]}
                />
                <Segmented
                  legend={t("details.ac")}
                  name="ac"
                  value={details.ac ? "on" : "off"}
                  onChange={(v) => setDetails({ ...details, ac: v === "on" })}
                  options={[
                    { value: "on", label: t("details.acOn") },
                    { value: "off", label: t("details.acOff") },
                  ]}
                />
                <NumberField
                  id="extra-load"
                  className="max-w-[16rem]"
                  label={t("details.load")}
                  unit={t("details.kgUnit")}
                  inputMode="numeric"
                  grouped
                  decimals={0}
                  value={details.loadKg}
                  onChange={(loadKg) => setDetails({ ...details, loadKg, loadAssumed: undefined })}
                  note={details.loadAssumed && <p className="assumed">{t(`factors.${details.loadAssumed}`)}</p>}
                  error={errors.load}
                />
              </div>
            </div>
          </section>

          {/* On arrival: the prices, the sum and the answer. */}
          <section aria-labelledby="part-end" className="part is-end">
            <h2 id="part-end" className="h-part">
              {t("parts.end")}
              <span className="h-part-sub">{arrived ?? t("parts.endSub")}</span>
            </h2>
            <div className="group space-y-3">
              <NumberField
                id="price-gasoline"
                className="pair"
                label={t("prices.gasoline")}
                prefix={t("prices.currency")}
                unit={t("prices.unit")}
                value={prices.gasoline}
                onChange={(gasoline) => setPrices((p) => ({ ...p, gasoline }))}
                error={errors.priceGasoline}
              />
              <NumberField
                id="price-ethanol"
                className="pair"
                label={<span className="text-ethanol">{t("prices.ethanol")}</span>}
                prefix={t("prices.currency")}
                unit={t("prices.unit")}
                value={prices.ethanol}
                onChange={(ethanol) => setPrices((p) => ({ ...p, ethanol }))}
                error={errors.priceEthanol}
              />
            </div>
            <div className="mt-6">
              {errorCount > 0 && (
                <p className="error-text mb-3" role="alert">
                  {t("errors.fixBelow", { count: errorCount })}
                </p>
              )}
              <button type="submit" className="btn btn-go">
                {t("actions.calculate")}
                <span aria-hidden="true">→</span>
              </button>
              {!prices.gasoline.trim() && !prices.ethanol.trim() && <p className="src mt-2">{t("prices.none")}</p>}
            </div>
            {snapshot && <Answer snapshot={snapshot} stale={stale} onSave={save} saved={saved} headingRef={resultHeading} />}
          </section>
        </div>
      </form>

      <Legend />

      <div className="band">
        <CompareCars snapshot={snapshot} />
      </div>
    </div>
  );
}

/** Each symbol on the page, explained once. */
function Legend() {
  const t = useTranslations("legend");
  return (
    <section aria-labelledby="legend-heading">
      <h2 id="legend-heading" className="sr-only">
        {t("heading")}
      </h2>
      <dl className="legend">
        <div>
          <span className="sym" aria-hidden="true">
            <i className="sym-road" />
          </span>
          <dt>{t("road")}</dt>
          <dd>{t("roadBody")}</dd>
        </div>
        <div>
          <span className="sym" aria-hidden="true">
            <i className="sym-tick" />
          </span>
          <dt>{t("ticks")}</dt>
          <dd>{t("ticksBody")}</dd>
        </div>
        <div>
          <span className="sym sym-note" aria-hidden="true">
            55%
          </span>
          <dt className="italic text-note">{t("assumed")}</dt>
          <dd>{t("assumedBody")}</dd>
        </div>
        <div>
          <span className="sym" aria-hidden="true">
            <i className="sym-range" />
          </span>
          <dt>{t("range")}</dt>
          <dd>{t("rangeBody")}</dd>
        </div>
      </dl>
    </section>
  );
}
