export interface Restaurant {
  placeId: string;
  hasGeneratedPlaceId: boolean;
  name: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  rating: number | null;
  userRatingsTotal: number | null;
  primaryType: string;
  types: string[];
  businessStatus: string;
  nationalPhoneNumber: string;
  internationalPhoneNumber: string;
  websiteUri: string;
  googleMapsUri: string;
  priceLevel: string;
  priceRange: string;
  priceRangeStartAmount: number | null;
  priceRangeEndAmount: number | null;
  priceRangeCurrencyCode: string;
  sourceCellIds: string[];
  firstSeenAtUtc: string;
  lastSeenAtUtc: string;
  sourcePlatform: string;
  notes: string;
  uploadedDate: string;
}

export interface CsvValidationIssue {
  rowNumber: number;
  type:
    | "invalid_coordinate"
    | "invalid_number"
    | "missing_header"
    | "missing_coordinate"
    | "parse_error";
  message: string;
}

export interface DataSummary {
  totalRows: number;
  validRestaurants: number;
  visibleRestaurants: number;
  invalidRows: number;
  invalidCoordinateRows: number;
  missingCoordinateRows: number;
  duplicateRowsRemoved: number;
  missingPlaceIds: number;
  operationalRestaurants: number;
  temporarilyClosedRestaurants: number;
  permanentlyClosedRestaurants: number;
  validationIssues: CsvValidationIssue[];
}

export interface CsvParseResult {
  restaurants: Restaurant[];
  summary: DataSummary;
  filename: string;
}

export interface MarkerMetadata {
  placeId: string;
  ratingBucket: "highest" | "strong" | "standard" | "neutral";
  selected: boolean;
}

export interface MapViewportBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}
