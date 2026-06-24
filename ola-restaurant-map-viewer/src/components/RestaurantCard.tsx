import { MapPin, Star } from "lucide-react";
import type { Restaurant } from "../types/restaurant";
import { formatPriceInfo } from "../lib/currency";
import { toReadableLabel } from "../lib/text";
import { StatusBadge } from "./RestaurantDetails";

export function RestaurantCard({
  restaurant,
  selected,
  distanceKm,
  onSelect,
}: {
  restaurant: Restaurant;
  selected: boolean;
  distanceKm?: number;
  onSelect: (restaurant: Restaurant) => void;
}) {
  const price = formatPriceInfo(restaurant);
  return (
    <button
      type="button"
      className={`block h-full w-full overflow-hidden rounded-lg border p-3 text-left focus:outline-none focus:ring-2 focus:ring-brand ${
        selected ? "border-brand bg-teal-50 shadow-sm" : "border-line bg-white hover:bg-slate-50"
      }`}
      onClick={() => onSelect(restaurant)}
      data-place-id={restaurant.placeId}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="line-clamp-2 min-w-0 text-sm font-semibold text-ink">{restaurant.name}</h3>
        {restaurant.rating !== null ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-1 text-xs font-medium text-accent">
            {restaurant.rating.toFixed(1)}
            <Star aria-hidden="true" size={12} fill="currentColor" />
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
        {restaurant.userRatingsTotal !== null ? <span>{restaurant.userRatingsTotal.toLocaleString()} ratings</span> : null}
        {restaurant.primaryType ? <span>{toReadableLabel(restaurant.primaryType)}</span> : null}
        {restaurant.sourcePlatform ? <span>{restaurant.sourcePlatform}</span> : null}
        {price ? <span>{price}</span> : null}
        {distanceKm !== undefined ? <span>{distanceKm.toFixed(1)} km</span> : null}
      </div>
      {restaurant.formattedAddress ? (
        <p className="mt-2 flex gap-1 text-xs leading-5 text-muted">
          <MapPin aria-hidden="true" size={13} className="mt-1 shrink-0" />
          <span className="line-clamp-2">{restaurant.formattedAddress}</span>
        </p>
      ) : null}
      <div className="mt-2">
        <StatusBadge status={restaurant.businessStatus} />
      </div>
    </button>
  );
}
