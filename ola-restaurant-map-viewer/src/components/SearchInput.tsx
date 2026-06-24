import { Search, X } from "lucide-react";

export function SearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">Search</span>
      <span className="flex items-center rounded-md border border-line bg-white px-3 focus-within:ring-2 focus-within:ring-brand">
        <Search aria-hidden="true" size={16} className="text-muted" />
        <input
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-ink outline-none"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Name, address, type, place ID"
          aria-label="Search restaurants"
        />
        {value ? (
          <button type="button" aria-label="Clear search" onClick={() => onChange("")}>
            <X aria-hidden="true" size={16} className="text-muted" />
          </button>
        ) : null}
      </span>
    </label>
  );
}
