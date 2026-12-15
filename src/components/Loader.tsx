/** Waiting on a service: a short piece of road running along a hairline, and what is happening. */
export function Loader({ label, hideLabel = false }: { label: string; hideLabel?: boolean }) {
  return (
    <span className="loading" role="status">
      <i aria-hidden="true" />
      <span className={hideLabel ? "sr-only" : undefined}>{label}</span>
    </span>
  );
}
