import { SlidersHorizontal } from "lucide-react";
import type { FilterState } from "../types/filters";
import { defaultFilters } from "../types/filters";
import type { Restaurant } from "../types/restaurant";
import { countActiveFilters } from "../lib/restaurantFilters";
import { toReadableLabel } from "../lib/text";

export function FilterPanel({
  filters,
  restaurants,
  onChange,
}: {
  filters: FilterState;
  restaurants: Restaurant[];
  onChange: (filters: FilterState) => void;
}) {
  const primaryTypes = Array.from(new Set(restaurants.map((item) => item.primaryType).filter(Boolean))).sort();
  const priceLevels = Array.from(new Set(restaurants.map((item) => item.priceLevel).filter(Boolean))).sort();
  const sources = Array.from(new Set(restaurants.map((item) => item.sourcePlatform).filter(Boolean))).sort();
  const uploadedDates = Array.from(new Set(restaurants.map((item) => item.uploadedDate).filter(Boolean))).sort();
  const activeCount = countActiveFilters(filters);

  return (
    <section className="rounded-lg border border-line bg-white p-3">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <SlidersHorizontal aria-hidden="true" size={16} />
          Filters
        </h2>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-muted">{activeCount} active</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Select
          label="Rating"
          value={filters.minRating?.toString() ?? ""}
          onChange={(value) => onChange({ ...filters, minRating: value ? Number(value) : null })}
          options={["", "4", "4.2", "4.5", "4.7", "4.8"].map((value) => ({
            value,
            label: value ? `${value}+` : "Any rating",
          }))}
        />
        <Select
          label="Reviews"
          value={filters.minRatingCount?.toString() ?? ""}
          onChange={(value) => onChange({ ...filters, minRatingCount: value ? Number(value) : null })}
          options={["", "100", "500", "1000", "5000", "10000"].map((value) => ({
            value,
            label: value ? `${Number(value).toLocaleString()}+` : "Any count",
          }))}
        />
        <Select
          label="Status"
          value={filters.businessStatus}
          onChange={(value) => onChange({ ...filters, businessStatus: value as FilterState["businessStatus"] })}
          options={[
            { value: "all", label: "All" },
            { value: "OPERATIONAL", label: "Operational" },
            { value: "CLOSED_TEMPORARILY", label: "Temporarily closed" },
            { value: "CLOSED_PERMANENTLY", label: "Permanently closed" },
            { value: "UNKNOWN", label: "Unknown" },
          ]}
        />
        <Select
          label="Type"
          value={filters.primaryType}
          onChange={(value) => onChange({ ...filters, primaryType: value })}
          options={[
            { value: "all", label: "All" },
            ...primaryTypes.map((type) => ({ value: type, label: toReadableLabel(type) })),
          ]}
        />
        <Select
          label="Price level"
          value={filters.priceLevel}
          onChange={(value) => onChange({ ...filters, priceLevel: value })}
          options={[
            { value: "all", label: "All" },
            ...priceLevels.map((level) => ({ value: level, label: toReadableLabel(level) })),
          ]}
        />
        <Select
          label="Source"
          value={filters.sourcePlatform}
          onChange={(value) => onChange({ ...filters, sourcePlatform: value })}
          options={[
            { value: "all", label: "All" },
            ...sources.map((source) => ({ value: source, label: source })),
          ]}
        />
        <Select
          label="Import date"
          value={filters.uploadedDate}
          onChange={(value) => onChange({ ...filters, uploadedDate: value })}
          options={[
            { value: "all", label: "All" },
            ...uploadedDates.map((date) => ({ value: date, label: date })),
          ]}
        />
        <label className="text-xs text-muted">
          Min price
          <input
            className="mt-1 w-full rounded-md border border-line px-2 py-2 text-sm text-ink"
            type="number"
            value={filters.minPrice ?? ""}
            onChange={(event) =>
              onChange({ ...filters, minPrice: event.target.value ? Number(event.target.value) : null })
            }
          />
        </label>
        <label className="text-xs text-muted">
          Max price
          <input
            className="mt-1 w-full rounded-md border border-line px-2 py-2 text-sm text-ink"
            type="number"
            value={filters.maxPrice ?? ""}
            onChange={(event) =>
              onChange({ ...filters, maxPrice: event.target.value ? Number(event.target.value) : null })
            }
          />
        </label>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={filters.searchMapArea}
          onChange={(event) => onChange({ ...filters, searchMapArea: event.target.checked })}
        />
        Search this map area
      </label>
      <button
        type="button"
        className="mt-3 w-full rounded-md border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-slate-50"
        onClick={() => onChange(defaultFilters)}
      >
        Reset filters
      </button>
    </section>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-xs text-muted">
      {label}
      <select
        className="mt-1 w-full rounded-md border border-line bg-white px-2 py-2 text-sm text-ink"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value || option.label} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
