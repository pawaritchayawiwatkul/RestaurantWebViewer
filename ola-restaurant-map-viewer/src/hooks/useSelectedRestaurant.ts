import { useCallback, useEffect, useMemo, useState } from "react";
import type { Restaurant } from "../types/restaurant";

export function useSelectedRestaurant(restaurants: Restaurant[]) {
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(() => {
    return new URLSearchParams(window.location.search).get("place_id");
  });

  const selectedRestaurant = useMemo(
    () => restaurants.find((restaurant) => restaurant.placeId === selectedPlaceId) ?? null,
    [restaurants, selectedPlaceId],
  );

  useEffect(() => {
    if (!selectedPlaceId) return;
    if (restaurants.length > 0 && !selectedRestaurant) {
      const url = new URL(window.location.href);
      url.searchParams.delete("place_id");
      window.history.replaceState({}, "", url);
      setSelectedPlaceId(null);
    }
  }, [restaurants.length, selectedPlaceId, selectedRestaurant]);

  const selectRestaurant = useCallback((placeId: string | null) => {
    setSelectedPlaceId(placeId);
    const url = new URL(window.location.href);
    if (placeId) {
      url.searchParams.set("place_id", placeId);
    } else {
      url.searchParams.delete("place_id");
    }
    window.history.replaceState({}, "", url);
  }, []);

  return { selectedPlaceId, selectedRestaurant, selectRestaurant };
}
