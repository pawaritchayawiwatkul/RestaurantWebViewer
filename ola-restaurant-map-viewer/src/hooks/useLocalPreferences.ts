import { useEffect, useState } from "react";
import type { FilterState, LocalPreferences, SortOption } from "../types/filters";
import { defaultFilters } from "../types/filters";

const STORAGE_KEY = "ola-restaurant-map-viewer-preferences";

const fallback: LocalPreferences = {
  rememberFilters: false,
  filters: defaultFilters,
  sortOption: "most-reviewed",
  mobileSheetOpen: true,
};

function readStoredPreferences(): LocalPreferences {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return fallback;
    return { ...fallback, ...JSON.parse(stored) } as LocalPreferences;
  } catch {
    return fallback;
  }
}

export function useLocalPreferences() {
  const [rememberFilters, setRememberFilters] = useState(() => readStoredPreferences().rememberFilters);
  const [filters, setFilters] = useState<FilterState>(() => readStoredPreferences().filters);
  const [sortOption, setSortOption] = useState<SortOption>(() => readStoredPreferences().sortOption);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(() => readStoredPreferences().mobileSheetOpen);

  useEffect(() => {
    if (!rememberFilters) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const payload: LocalPreferences = { rememberFilters, filters, sortOption, mobileSheetOpen };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [filters, mobileSheetOpen, rememberFilters, sortOption]);

  return {
    rememberFilters,
    setRememberFilters,
    filters,
    setFilters,
    sortOption,
    setSortOption,
    mobileSheetOpen,
    setMobileSheetOpen,
  };
}
