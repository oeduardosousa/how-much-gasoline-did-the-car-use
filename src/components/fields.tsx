"use client";

import { useId, type ReactNode } from "react";
import { useFormatter, useLocale } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { parseLocaleNumber, thousandsMark } from "@/lib/trip/compute";

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-2 flex items-start gap-2 t-body-sm text-error">
      <AlertTriangle aria-hidden size={18} strokeWidth={2} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/**
 * Number input that accepts comma or point decimals and shows the locale
 * format on blur. The raw text is the state; parsing happens at the edges.
 */
export function NumberField({
  id,
  label,
  unit,
  value,
  onChange,
  error,
  hint,
  decimals = 2,
  inputMode = "decimal",
  labelClass = "t-label",
  grouped = false,
}: {
  id?: string;
  label: ReactNode;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  error?: ReactNode;
  hint?: ReactNode;
  decimals?: number;
  inputMode?: "decimal" | "numeric";
  labelClass?: string;
  /** A whole quantity (km, kg): the locale's grouping mark means thousands. */
  grouped?: boolean;
}) {
  const uid = useId();
  const inputId = id ?? `${uid}-n`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const format = useFormatter();
  const locale = useLocale();

  return (
    <div>
      <label htmlFor={inputId} className={`${labelClass} block mb-2`}>
        {label}
      </label>
      <div className="field-unit">
        <input
          id={inputId}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          maxLength={12}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? errorId : "", hint ? hintId : ""].filter(Boolean).join(" ") || undefined}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => {
            const n = parseLocaleNumber(value, grouped ? thousandsMark(locale) : undefined);
            if (n !== null) onChange(format.number(n, { maximumFractionDigits: decimals, useGrouping: false }));
          }}
          className="field num"
        />
        <span className="unit t-label" aria-hidden="true">
          {unit}
        </span>
      </div>
      {hint && (
        <p id={hintId} className="mt-2 t-body-sm text-ink-muted">
          {hint}
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

export function Segmented<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  hideLegend = false,
}: {
  legend: ReactNode;
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  /** When a visible heading already asks the question, keep the legend for screen readers only. */
  hideLegend?: boolean;
}) {
  return (
    <fieldset>
      <legend className={hideLegend ? "sr-only" : "t-label mb-2"}>{legend}</legend>
      <div className="seg t-label">
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Amber warning plate: inline, with an optional manual alternative. */
export function WarningPlate({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="plate flex flex-wrap items-center gap-x-4 gap-y-2" role="alert">
      <AlertTriangle aria-hidden size={20} strokeWidth={2} className="shrink-0" />
      <p className="t-body-sm flex-1 min-w-[16ch]">{children}</p>
      {action}
    </div>
  );
}

export function StepHeading({ n, children, id, hint }: { n: number; children: ReactNode; id?: string; hint?: ReactNode }) {
  const heading = (
    <h2 id={id} className="flex items-center gap-3 t-title uppercase">
      <span className="num inline-flex h-9 w-9 shrink-0 items-center justify-center bg-ink text-board t-data" aria-hidden="true">
        {n}
      </span>
      <span>{children}</span>
    </h2>
  );
  if (!hint) return heading;
  return (
    <div>
      {heading}
      <p className="mt-2 t-body-sm text-ink-muted max-w-[52ch]">{hint}</p>
    </div>
  );
}
