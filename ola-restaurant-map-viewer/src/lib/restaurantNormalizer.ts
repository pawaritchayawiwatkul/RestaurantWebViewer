import type { CsvValidationIssue, Restaurant } from "../types/restaurant";
import { normalizeString, splitMultiValue } from "./text";

type CsvRow = Record<string, unknown>;

const requiredColumns = ["latitude", "longitude"];
const columnAliases: Record<string, string> = {
  address: "formatted_address",
  category: "primary_type",
  "google maps url": "google_maps_uri",
  google_maps_url: "google_maps_uri",
  import_date: "uploaded_date",
  lat: "latitude",
  latitude: "latitude",
  lng: "longitude",
  lon: "longitude",
  longitude: "longitude",
  name: "name",
  notes: "notes",
  phone: "national_phone_number",
  phone_number: "national_phone_number",
  platform: "source_platform",
  restaurant_name: "name",
  review_count: "user_ratings_total",
  reviews: "user_ratings_total",
  source: "source_platform",
  source_platform: "source_platform",
  uploaded_date: "uploaded_date",
  ละติจูด: "latitude",
  ลองจิจูด: "longitude",
  ชื่อร้าน: "name",
  ที่อยู่: "formatted_address",
};

export function normalizeHeader(header: string): string {
  return header.replace(/^\ufeff/, "").trim();
}

function canonicalHeader(header: string): string {
  const normalized = normalizeHeader(header);
  const key = normalized.toLocaleLowerCase().replace(/\s+/g, "_");
  return columnAliases[key] ?? columnAliases[normalized] ?? key;
}

export function normalizeRowKeys(row: CsvRow): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(row)) {
    const canonical = canonicalHeader(key);
    normalized[canonical] ||= normalizeString(value);
  }
  return normalized;
}

export function toNumber(value: string): number | null {
  const normalized = normalizeString(value);
  if (!normalized) {
    return null;
  }
  const numeric = Number(normalized.replace(/,/g, ""));
  return Number.isFinite(numeric) ? numeric : null;
}

export function hasRequiredHeaders(headers: string[]): boolean {
  const normalized = new Set(headers.map(canonicalHeader));
  return requiredColumns.every((header) => normalized.has(header));
}

export function makeFallbackPlaceId(row: Record<string, string>, latitude: number, longitude: number) {
  const input = [
    normalizeString(row.name).toLocaleLowerCase(),
    latitude.toFixed(6),
    longitude.toFixed(6),
    normalizeString(row.formatted_address).toLocaleLowerCase(),
  ].join("|");
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(index);
    hash |= 0;
  }
  return `generated-${Math.abs(hash).toString(36)}`;
}

export function normalizeRestaurant(
  rawRow: CsvRow,
  rowNumber: number,
): { restaurant: Restaurant | null; issue: CsvValidationIssue | null } {
  const row = normalizeRowKeys(rawRow);
  const latitude = toNumber(row.latitude);
  const longitude = toNumber(row.longitude);

  if (latitude === null || longitude === null) {
    return {
      restaurant: null,
      issue: {
        rowNumber,
        type: "missing_coordinate",
        message: "Latitude and longitude are required for map display.",
      },
    };
  }

  if (
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return {
      restaurant: null,
      issue: {
        rowNumber,
        type: "invalid_coordinate",
        message: "Latitude and longitude must be finite values within valid coordinate bounds.",
      },
    };
  }

  const originalPlaceId = normalizeString(row.place_id);
  const placeId = originalPlaceId || makeFallbackPlaceId(row, latitude, longitude);

  return {
    restaurant: {
      placeId,
      hasGeneratedPlaceId: !originalPlaceId,
      name: normalizeString(row.name) || "Unnamed restaurant",
      formattedAddress: normalizeString(row.formatted_address),
      latitude,
      longitude,
      rating: toNumber(row.rating),
      userRatingsTotal: toNumber(row.user_ratings_total),
      primaryType: normalizeString(row.primary_type),
      types: splitMultiValue(row.types),
      businessStatus: normalizeString(row.business_status) || "UNKNOWN",
      nationalPhoneNumber: normalizeString(row.national_phone_number),
      internationalPhoneNumber: normalizeString(row.international_phone_number),
      websiteUri: normalizeString(row.website_uri),
      googleMapsUri: normalizeString(row.google_maps_uri),
      priceLevel: normalizeString(row.price_level),
      priceRange: normalizeString(row.price_range),
      priceRangeStartAmount: toNumber(row.price_range_start_amount),
      priceRangeEndAmount: toNumber(row.price_range_end_amount),
      priceRangeCurrencyCode: normalizeString(row.price_range_currency_code).toUpperCase(),
      sourceCellIds: splitMultiValue(row.source_cell_ids),
      firstSeenAtUtc: normalizeString(row.first_seen_at_utc),
      lastSeenAtUtc: normalizeString(row.last_seen_at_utc),
      sourcePlatform: normalizeString(row.source_platform),
      notes: normalizeString(row.notes),
      uploadedDate: normalizeString(row.uploaded_date),
    },
    issue: null,
  };
}

function validTimestamp(value: string): number {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function mergeArrays(primary: string[], secondary: string[]): string[] {
  return Array.from(new Set([...primary, ...secondary].filter(Boolean)));
}

export function mergeDuplicateRestaurants(restaurants: Restaurant[]): {
  restaurants: Restaurant[];
  duplicatesRemoved: number;
} {
  const byId = new Map<string, Restaurant>();
  let duplicatesRemoved = 0;

  for (const restaurant of restaurants) {
    const existing = byId.get(restaurant.placeId);
    if (!existing) {
      byId.set(restaurant.placeId, restaurant);
      continue;
    }

    duplicatesRemoved += 1;
    const primary =
      validTimestamp(restaurant.lastSeenAtUtc) > validTimestamp(existing.lastSeenAtUtc)
        ? restaurant
        : existing;
    const secondary = primary === restaurant ? existing : restaurant;

    byId.set(restaurant.placeId, {
      ...primary,
      hasGeneratedPlaceId: primary.hasGeneratedPlaceId && secondary.hasGeneratedPlaceId,
      name: primary.name || secondary.name,
      formattedAddress: primary.formattedAddress || secondary.formattedAddress,
      rating: primary.rating ?? secondary.rating,
      userRatingsTotal: primary.userRatingsTotal ?? secondary.userRatingsTotal,
      primaryType: primary.primaryType || secondary.primaryType,
      types: mergeArrays(primary.types, secondary.types),
      businessStatus: primary.businessStatus || secondary.businessStatus,
      nationalPhoneNumber: primary.nationalPhoneNumber || secondary.nationalPhoneNumber,
      internationalPhoneNumber: primary.internationalPhoneNumber || secondary.internationalPhoneNumber,
      websiteUri: primary.websiteUri || secondary.websiteUri,
      googleMapsUri: primary.googleMapsUri || secondary.googleMapsUri,
      priceLevel: primary.priceLevel || secondary.priceLevel,
      priceRange: primary.priceRange || secondary.priceRange,
      priceRangeStartAmount: primary.priceRangeStartAmount ?? secondary.priceRangeStartAmount,
      priceRangeEndAmount: primary.priceRangeEndAmount ?? secondary.priceRangeEndAmount,
      priceRangeCurrencyCode: primary.priceRangeCurrencyCode || secondary.priceRangeCurrencyCode,
      sourceCellIds: mergeArrays(primary.sourceCellIds, secondary.sourceCellIds),
      firstSeenAtUtc: primary.firstSeenAtUtc || secondary.firstSeenAtUtc,
      lastSeenAtUtc: primary.lastSeenAtUtc || secondary.lastSeenAtUtc,
      sourcePlatform: primary.sourcePlatform || secondary.sourcePlatform,
      notes: primary.notes || secondary.notes,
      uploadedDate: primary.uploadedDate || secondary.uploadedDate,
    });
  }

  return { restaurants: Array.from(byId.values()), duplicatesRemoved };
}
