import type { DataSummary, Restaurant } from "../types/restaurant";

export function summarizeVisibleRestaurants(summary: DataSummary, visibleRestaurants: Restaurant[]): DataSummary {
  return {
    ...summary,
    visibleRestaurants: visibleRestaurants.length,
  };
}
