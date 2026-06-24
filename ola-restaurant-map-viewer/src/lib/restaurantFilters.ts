import type { FilterState } from "../types/filters";
import type { MapViewportBounds, Restaurant } from "../types/restaurant";
import { normalizeSearchText } from "./text";

function matchesSearch(restaurant: Restaurant, search: string): boolean {
  const normalized = normalizeSearchText(search);
  if (!normalized) {
    return true;
  }
  const searchable = [
    restaurant.name,
    restaurant.formattedAddress,
    restaurant.primaryType,
    restaurant.types.join(" "),
    restaurant.placeId,
    restaurant.nationalPhoneNumber,
    restaurant.internationalPhoneNumber,
    restaurant.sourcePlatform,
    restaurant.notes,
  ]
    .join(" ")
    .toLocaleLowerCase();
  return searchable.includes(normalized);
}

function matchesViewport(restaurant: Restaurant, viewport: MapViewportBounds | null): boolean {
  if (!viewport) {
    return true;
  }
  return (
    restaurant.latitude <= viewport.north &&
    restaurant.latitude >= viewport.south &&
    restaurant.longitude <= viewport.east &&
    restaurant.longitude >= viewport.west
  );
}

function matchesPriceRange(restaurant: Restaurant, filters: FilterState): boolean {
  if (filters.minPrice === null && filters.maxPrice === null) {
    return true;
  }
  const values = [restaurant.priceRangeStartAmount, restaurant.priceRangeEndAmount].filter(
    (value): value is number => value !== null,
  );
  if (values.length === 0) {
    return false;
  }
  const low = Math.min(...values);
  const high = Math.max(...values);
  return (
    (filters.minPrice === null || high >= filters.minPrice) &&
    (filters.maxPrice === null || low <= filters.maxPrice)
  );
}

export function filterRestaurants(
  restaurants: Restaurant[],
  filters: FilterState,
  viewport: MapViewportBounds | null,
): Restaurant[] {
  return restaurants.filter((restaurant) => {
    if (!matchesSearch(restaurant, filters.search)) return false;
    if (filters.minRating !== null && (restaurant.rating ?? 0) < filters.minRating) return false;
    if (
      filters.minRatingCount !== null &&
      (restaurant.userRatingsTotal ?? 0) < filters.minRatingCount
    ) {
      return false;
    }
    if (filters.businessStatus !== "all") {
      if (filters.businessStatus === "UNKNOWN") {
        if (restaurant.businessStatus && restaurant.businessStatus !== "UNKNOWN") return false;
      } else if (restaurant.businessStatus !== filters.businessStatus) {
        return false;
      }
    }
    if (filters.primaryType !== "all" && restaurant.primaryType !== filters.primaryType) return false;
    if (filters.priceLevel !== "all" && restaurant.priceLevel !== filters.priceLevel) return false;
    if (filters.sourcePlatform !== "all" && restaurant.sourcePlatform !== filters.sourcePlatform) return false;
    if (filters.uploadedDate !== "all" && restaurant.uploadedDate !== filters.uploadedDate) return false;
    if (!matchesPriceRange(restaurant, filters)) return false;
    if (filters.searchMapArea && !matchesViewport(restaurant, viewport)) return false;
    return true;
  });
}

export function countActiveFilters(filters: FilterState): number {
  return [
    filters.search,
    filters.minRating,
    filters.minRatingCount,
    filters.businessStatus !== "all" ? filters.businessStatus : null,
    filters.primaryType !== "all" ? filters.primaryType : null,
    filters.priceLevel !== "all" ? filters.priceLevel : null,
    filters.sourcePlatform !== "all" ? filters.sourcePlatform : null,
    filters.uploadedDate !== "all" ? filters.uploadedDate : null,
    filters.minPrice,
    filters.maxPrice,
    filters.searchMapArea,
  ].filter(Boolean).length;
}
