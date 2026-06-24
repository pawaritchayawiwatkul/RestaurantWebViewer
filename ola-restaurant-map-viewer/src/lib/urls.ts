import type { Restaurant } from "../types/restaurant";

export function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function createGoogleMapsSearchUrl(restaurant: Restaurant): string {
  const query = `${restaurant.name} ${restaurant.latitude},${restaurant.longitude}`;
  const url = new URL("https://www.google.com/maps/search/");
  url.searchParams.set("api", "1");
  url.searchParams.set("query", query);
  return url.toString();
}

export function getGoogleMapsUrl(restaurant: Restaurant): string {
  return isSafeHttpUrl(restaurant.googleMapsUri)
    ? restaurant.googleMapsUri
    : createGoogleMapsSearchUrl(restaurant);
}
