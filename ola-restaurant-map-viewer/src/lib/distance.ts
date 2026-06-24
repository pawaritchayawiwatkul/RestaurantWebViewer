import type { Restaurant } from "../types/restaurant";

const EARTH_RADIUS_KM = 6371;

export function haversineDistanceKm(
  start: { latitude: number; longitude: number },
  end: { latitude: number; longitude: number },
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(end.latitude - start.latitude);
  const dLng = toRadians(end.longitude - start.longitude);
  const lat1 = toRadians(start.latitude);
  const lat2 = toRadians(end.latitude);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

export function distanceFromCenter(restaurant: Restaurant, center: { latitude: number; longitude: number }) {
  return haversineDistanceKm(center, {
    latitude: restaurant.latitude,
    longitude: restaurant.longitude,
  });
}
