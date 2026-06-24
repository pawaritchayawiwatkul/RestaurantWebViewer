export type BusinessStatusFilter =
  | "all"
  | "OPERATIONAL"
  | "CLOSED_TEMPORARILY"
  | "CLOSED_PERMANENTLY"
  | "UNKNOWN";

export type SortOption =
  | "highest-rating"
  | "most-reviewed"
  | "name-asc"
  | "name-desc"
  | "recently-seen"
  | "lowest-price"
  | "highest-price"
  | "distance";

export interface FilterState {
  search: string;
  minRating: number | null;
  minRatingCount: number | null;
  businessStatus: BusinessStatusFilter;
  primaryType: string;
  priceLevel: string;
  sourcePlatform: string;
  uploadedDate: string;
  minPrice: number | null;
  maxPrice: number | null;
  searchMapArea: boolean;
}

export interface LocalPreferences {
  rememberFilters: boolean;
  filters: FilterState;
  sortOption: SortOption;
  mobileSheetOpen: boolean;
}

export const defaultFilters: FilterState = {
  search: "",
  minRating: null,
  minRatingCount: null,
  businessStatus: "all",
  primaryType: "all",
  priceLevel: "all",
  sourcePlatform: "all",
  uploadedDate: "all",
  minPrice: null,
  maxPrice: null,
  searchMapArea: false,
};
