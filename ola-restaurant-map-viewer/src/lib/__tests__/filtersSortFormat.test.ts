import { describe, expect, it } from "vitest";
import type { Restaurant } from "../../types/restaurant";
import { defaultFilters } from "../../types/filters";
import { formatPriceInfo } from "../currency";
import { formatDateTime } from "../dates";
import { haversineDistanceKm } from "../distance";
import { filterRestaurants } from "../restaurantFilters";
import { sortRestaurants } from "../restaurantSort";
import { createGoogleMapsSearchUrl, isSafeHttpUrl } from "../urls";

const base: Restaurant = {
  placeId: "a",
  hasGeneratedPlaceId: false,
  name: "ร้านไทย Ola",
  formattedAddress: "Bangkok",
  latitude: 13.7,
  longitude: 100.5,
  rating: 4.7,
  userRatingsTotal: 1000,
  primaryType: "thai_restaurant",
  types: ["thai_restaurant", "food"],
  businessStatus: "OPERATIONAL",
  nationalPhoneNumber: "02 123",
  internationalPhoneNumber: "",
  websiteUri: "https://example.com",
  googleMapsUri: "",
  priceLevel: "PRICE_LEVEL_INEXPENSIVE",
  priceRange: "",
  priceRangeStartAmount: 80,
  priceRangeEndAmount: 180,
  priceRangeCurrencyCode: "THB",
  sourceCellIds: ["a"],
  firstSeenAtUtc: "2026-01-01T00:00:00Z",
  lastSeenAtUtc: "2026-01-03T00:00:00Z",
  sourcePlatform: "Google",
  notes: "Good coverage",
  uploadedDate: "2026-06-24",
};

describe("filtering, sorting, formatting", () => {
  it("filters by rating, count, business status, primary type, and Thai search", () => {
    const restaurants = [base, { ...base, placeId: "b", name: "Other", rating: 4.1, userRatingsTotal: 10 }];
    const result = filterRestaurants(
      restaurants,
      {
        ...defaultFilters,
        search: "ร้านไทย",
        minRating: 4.5,
        minRatingCount: 500,
        businessStatus: "OPERATIONAL",
        primaryType: "thai_restaurant",
        sourcePlatform: "Google",
        uploadedDate: "2026-06-24",
      },
      null,
    );
    expect(result).toEqual([base]);
  });

  it("filters large datasets predictably", () => {
    const restaurants = Array.from({ length: 10_000 }, (_, index) => ({
      ...base,
      placeId: String(index),
      rating: index % 2 === 0 ? 4.8 : 4.1,
    }));
    expect(filterRestaurants(restaurants, { ...defaultFilters, minRating: 4.8 }, null)).toHaveLength(5000);
  });

  it("keeps stable sorting", () => {
    const restaurants = [
      { ...base, placeId: "a", name: "Same" },
      { ...base, placeId: "b", name: "Same" },
    ];
    expect(sortRestaurants(restaurants, "name-asc", { latitude: 13.7, longitude: 100.5 }).map((r) => r.placeId)).toEqual(["a", "b"]);
  });

  it("calculates Haversine distance", () => {
    expect(haversineDistanceKm({ latitude: 13.7563, longitude: 100.5018 }, { latitude: 13.7563, longitude: 100.5018 })).toBe(0);
  });

  it("formats currency and invalid dates safely", () => {
    expect(formatPriceInfo(base)).toContain("80");
    expect(formatDateTime("not-a-date")).toBe("");
  });

  it("validates URLs and creates Google Maps fallback URLs", () => {
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("https://example.com")).toBe(true);
    expect(createGoogleMapsSearchUrl(base)).toContain("google.com/maps/search");
  });
});
