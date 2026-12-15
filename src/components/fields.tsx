"use client";

import { useId, type ReactNode } from "react";
import { useFormatter, useLocale } from "next-intl";
import { parseLocaleNumber, thousandsMark } from "@/lib/trip/compute";

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="error-text">
      {children}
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
  prefix,
  value,
  onChange,
  error,
  note,
  decimals = 2,
  inputMode = "decimal",
  labelClass = "label",
  grouped = false,
  className = "",
}: {
  id?: string;
  label: ReactNode;
  unit?: string;
  prefix?: string;
  value: string;
  onChange: (value: string) => void;
  error?: ReactNode;
  /** A line under the field, such as an assumption. */
  note?: ReactNode;
  decimals?: number;
  inputMode?: "decimal" | "numeric";
  labelClass?: string;
  /** A whole quantity (km, kg): the locale's grouping mark means thousands. */
  grouped?: boolean;
  className?: string;
}) {
  const uid = useId();
  const inputId = id ?? `${uid}-n`;
  const errorId = `${inputId}-error`;
  const noteId = `${inputId}-note`;
  const format = useFormatter();
  const locale = useLocale();

  return (
    <div className={className}>
      <label htmlFor={inputId} className={labelClass}>
        {label}
      </label>
      <div className="field-unit">
        {prefix && (
          <span className="prefix" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          maxLength={12}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? errorId : "", note ? noteId : ""].filter(Boolean).join(" ") || undefined}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => {
            const n = parseLocaleNumber(value, grouped ? thousandsMark(locale) : undefined);
            if (n !== null) onChange(format.number(n, { maximumFractionDigits: decimals, useGrouping: false }));
          }}
          className={`field num ${prefix ? "has-prefix" : ""}`}
        />
        {unit && (
          <span className="unit" aria-hidden="true">
            {unit}
          </span>
        )}
      </div>
      {note && (
        <div id={noteId}>
          {note}
        </div>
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
  legendClass = "label",
}: {
  legend: ReactNode;
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  legendClass?: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={legendClass}>{legend}</legend>
      <div className="seg">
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

/** A service could not help: say so in one line and offer the manual way. */
export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1" role="alert">
      <p className="small text-road-dark">{children}</p>
      {action}
    </div>
  );
}
