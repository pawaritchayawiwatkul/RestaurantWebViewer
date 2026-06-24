import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Restaurant } from "../../types/restaurant";
import { RestaurantCard } from "../RestaurantCard";

const restaurant: Restaurant = {
  placeId: "a",
  hasGeneratedPlaceId: false,
  name: "Ola Cafe",
  formattedAddress: "Bangkok",
  latitude: 13.7,
  longitude: 100.5,
  rating: 4.8,
  userRatingsTotal: 1200,
  primaryType: "cafe",
  types: ["cafe", "food"],
  businessStatus: "OPERATIONAL",
  nationalPhoneNumber: "",
  internationalPhoneNumber: "",
  websiteUri: "",
  googleMapsUri: "",
  priceLevel: "",
  priceRange: "",
  priceRangeStartAmount: 80,
  priceRangeEndAmount: 180,
  priceRangeCurrencyCode: "THB",
  sourceCellIds: [],
  firstSeenAtUtc: "",
  lastSeenAtUtc: "",
  sourcePlatform: "Google",
  notes: "",
  uploadedDate: "2026-06-24",
};

describe("RestaurantCard", () => {
  it("renders restaurant details and selected state", () => {
    render(<RestaurantCard restaurant={restaurant} selected={true} onSelect={vi.fn()} />);
    expect(screen.getByRole("button", { name: /ola cafe/i })).toBeInTheDocument();
    expect(screen.getByText(/1,200 ratings/)).toBeInTheDocument();
    expect(screen.getByText(/Open \/ Operational/)).toBeInTheDocument();
  });

  it("renders empty state nearby through the list", async () => {
    const { RestaurantList } = await import("../RestaurantList");
    render(
      <RestaurantList
        restaurants={[]}
        selectedPlaceId={null}
        sortOption="most-reviewed"
        mapCenter={{ latitude: 13.7, longitude: 100.5 }}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText(/No restaurants found/)).toBeInTheDocument();
  });
});
