import { useMemo } from "react";
import type { SortOption, FilterState } from "../types/filters";
import type { MapViewportBounds, Restaurant } from "../types/restaurant";
import { filterRestaurants } from "../lib/restaurantFilters";
import { sortRestaurants } from "../lib/restaurantSort";

export function useFilteredRestaurants(
  restaurants: Restaurant[],
  filters: FilterState,
  sortOption: SortOption,
  viewport: MapViewportBounds | null,
  mapCenter: { latitude: number; longitude: number },
) {
  return useMemo(() => {
    const filtered = filterRestaurants(restaurants, filters, viewport);
    return sortRestaurants(filtered, sortOption, mapCenter);
  }, [filters, mapCenter, restaurants, sortOption, viewport]);
}
