import type { DataSummary as Summary } from "../types/restaurant";

export function DataSummary({ summary }: { summary: Summary }) {
  const items = [
    ["Total CSV rows", summary.totalRows],
    ["Valid restaurants", summary.validRestaurants],
    ["Visible restaurants", summary.visibleRestaurants],
    ["Invalid rows", summary.invalidRows],
    ["Invalid coordinates", summary.invalidCoordinateRows],
    ["Missing coordinates", summary.missingCoordinateRows],
    ["Duplicates removed", summary.duplicateRowsRemoved],
    ["Missing Place IDs", summary.missingPlaceIds],
    ["Operational", summary.operationalRestaurants],
    ["Temporarily closed", summary.temporarilyClosedRestaurants],
    ["Permanently closed", summary.permanentlyClosedRestaurants],
  ];

  return (
    <section className="rounded-lg border border-line bg-white p-3">
      <h2 className="mb-2 text-sm font-semibold text-ink">Data summary</h2>
      <dl className="grid grid-cols-2 gap-2">
        {items.map(([label, value]) => (
          <div key={label} className="rounded-md bg-slate-50 p-2">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-sm font-semibold text-ink">{Number(value).toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-medium text-ink">Validation report</summary>
        {summary.validationIssues.length ? (
          <ul className="mt-2 max-h-32 space-y-1 overflow-auto text-xs text-muted">
            {summary.validationIssues.slice(0, 100).map((issue, index) => (
              <li key={`${issue.rowNumber}-${issue.type}-${index}`}>
                Row {issue.rowNumber}: {issue.type.replace(/_/g, " ")}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-muted">No validation issues found.</p>
        )}
      </details>
    </section>
  );
}
