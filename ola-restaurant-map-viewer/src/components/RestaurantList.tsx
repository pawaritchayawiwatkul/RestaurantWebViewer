import { useMemo, useRef, useState } from "react";
import type { Restaurant } from "../types/restaurant";
import type { SortOption } from "../types/filters";
import { distanceFromCenter } from "../lib/distance";
import { RestaurantCard } from "./RestaurantCard";

const ROW_HEIGHT = 218;
const OVERSCAN = 6;

export function RestaurantList({
  restaurants,
  selectedPlaceId,
  sortOption,
  mapCenter,
  onSelect,
}: {
  restaurants: Restaurant[];
  selectedPlaceId: string | null;
  sortOption: SortOption;
  mapCenter: { latitude: number; longitude: number };
  onSelect: (restaurant: Restaurant) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(520);

  const range = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const end = Math.min(restaurants.length, Math.ceil((scrollTop + height) / ROW_HEIGHT) + OVERSCAN);
    return { start, end };
  }, [height, restaurants.length, scrollTop]);

  if (!restaurants.length) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-white p-6 text-center text-sm text-muted">
        No restaurants found.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="min-h-72 flex-1 overflow-auto pr-1"
      onScroll={(event) => {
        setScrollTop(event.currentTarget.scrollTop);
        setHeight(event.currentTarget.clientHeight);
      }}
      role="list"
      aria-label="Restaurant results"
    >
      <div style={{ height: restaurants.length * ROW_HEIGHT, position: "relative" }}>
        {restaurants.slice(range.start, range.end).map((restaurant, index) => {
          const absoluteIndex = range.start + index;
          return (
            <div
              key={restaurant.placeId}
              className="pb-3"
              style={{
                height: ROW_HEIGHT,
                left: 0,
                position: "absolute",
                right: 0,
                top: absoluteIndex * ROW_HEIGHT,
              }}
              role="listitem"
            >
              <RestaurantCard
                restaurant={restaurant}
                selected={restaurant.placeId === selectedPlaceId}
                distanceKm={sortOption === "distance" ? distanceFromCenter(restaurant, mapCenter) : undefined}
                onSelect={onSelect}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
