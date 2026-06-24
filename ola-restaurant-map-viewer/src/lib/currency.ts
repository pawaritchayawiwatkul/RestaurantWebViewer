import type { Restaurant } from "../types/restaurant";

function formatAmount(amount: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: currencyCode ? "currency" : "decimal",
      currency: currencyCode || undefined,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currencyCode} ${amount.toLocaleString()}`.trim();
  }
}

export function formatPriceLevel(priceLevel: string): string {
  const match = priceLevel.match(/(\d+)/);
  if (!match) return priceLevel;
  const count = Math.min(Math.max(Number(match[1]), 1), 4);
  return "฿".repeat(count);
}

export function formatPriceInfo(restaurant: Pick<Restaurant, "priceLevel" | "priceRange" | "priceRangeStartAmount" | "priceRangeEndAmount" | "priceRangeCurrencyCode">): string {
  if (restaurant.priceRangeStartAmount !== null && restaurant.priceRangeEndAmount !== null) {
    return `${formatAmount(restaurant.priceRangeStartAmount, restaurant.priceRangeCurrencyCode)}–${formatAmount(
      restaurant.priceRangeEndAmount,
      restaurant.priceRangeCurrencyCode,
    )}`;
  }
  if (restaurant.priceRangeStartAmount !== null) {
    return `From ${formatAmount(restaurant.priceRangeStartAmount, restaurant.priceRangeCurrencyCode)}`;
  }
  if (restaurant.priceRangeEndAmount !== null) {
    return `Up to ${formatAmount(restaurant.priceRangeEndAmount, restaurant.priceRangeCurrencyCode)}`;
  }
  if (restaurant.priceRange) return restaurant.priceRange;
  if (restaurant.priceLevel) return formatPriceLevel(restaurant.priceLevel);
  return "";
}
