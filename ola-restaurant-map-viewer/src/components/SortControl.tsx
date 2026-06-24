import type { SortOption } from "../types/filters";

const options: { value: SortOption; label: string }[] = [
  { value: "most-reviewed", label: "Most reviewed" },
  { value: "highest-rating", label: "Highest rating" },
  { value: "name-asc", label: "Name A-Z" },
  { value: "name-desc", label: "Name Z-A" },
  { value: "recently-seen", label: "Recently seen" },
  { value: "lowest-price", label: "Lowest estimated price" },
  { value: "highest-price", label: "Highest estimated price" },
  { value: "distance", label: "Distance from map center" },
];

export function SortControl({
  value,
  onChange,
}: {
  value: SortOption;
  onChange: (value: SortOption) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">Sort</span>
      <select
        className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand"
        value={value}
        onChange={(event) => onChange(event.target.value as SortOption)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
