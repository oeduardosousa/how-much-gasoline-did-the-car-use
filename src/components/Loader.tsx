/** The board's loading row: one amber segment chasing unlit ones, shown after 300ms. */
export function Loader({ label, hideLabel = false }: { label: string; hideLabel?: boolean }) {
  return (
    <span role="status" className="inline-flex items-center gap-3">
      <span className="chase" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      <span className={hideLabel ? "sr-only" : "t-body-sm text-ink-muted"}>{label}</span>
    </span>
  );
}
