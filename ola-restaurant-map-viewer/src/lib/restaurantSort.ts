import type { SortOption } from "../types/filters";
import type { Restaurant } from "../types/restaurant";
import { distanceFromCenter } from "./distance";

function estimatedPrice(restaurant: Restaurant): number | null {
  if (restaurant.priceRangeStartAmount !== null && restaurant.priceRangeEndAmount !== null) {
    return (restaurant.priceRangeStartAmount + restaurant.priceRangeEndAmount) / 2;
  }
  return restaurant.priceRangeStartAmount ?? restaurant.priceRangeEndAmount;
}

function timestamp(value: string): number {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortRestaurants(
  restaurants: Restaurant[],
  sortOption: SortOption,
  mapCenter: { latitude: number; longitude: number },
): Restaurant[] {
  return restaurants
    .map((restaurant, index) => ({ restaurant, index }))
    .sort((left, right) => {
      const a = left.restaurant;
      const b = right.restaurant;
      let result = 0;

      switch (sortOption) {
        case "highest-rating":
          result = (b.rating ?? -1) - (a.rating ?? -1) || (b.userRatingsTotal ?? 0) - (a.userRatingsTotal ?? 0);
          break;
        case "most-reviewed":
          result = (b.userRatingsTotal ?? 0) - (a.userRatingsTotal ?? 0) || (b.rating ?? 0) - (a.rating ?? 0);
          break;
        case "name-asc":
          result = a.name.localeCompare(b.name);
          break;
        case "name-desc":
          result = b.name.localeCompare(a.name);
          break;
        case "recently-seen":
          result = timestamp(b.lastSeenAtUtc) - timestamp(a.lastSeenAtUtc);
          break;
        case "lowest-price":
          result = (estimatedPrice(a) ?? Number.POSITIVE_INFINITY) - (estimatedPrice(b) ?? Number.POSITIVE_INFINITY);
          break;
        case "highest-price":
          result = (estimatedPrice(b) ?? Number.NEGATIVE_INFINITY) - (estimatedPrice(a) ?? Number.NEGATIVE_INFINITY);
          break;
        case "distance":
          result = distanceFromCenter(a, mapCenter) - distanceFromCenter(b, mapCenter);
          break;
      }

      return result || left.index - right.index;
    })
    .map(({ restaurant }) => restaurant);
}
