import { useMemo, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { AppHeader } from "./components/AppHeader";
import { CsvUploader } from "./components/CsvUploader";
import { DataSummary } from "./components/DataSummary";
import { FilterPanel } from "./components/FilterPanel";
import { GoogleMapView } from "./components/GoogleMapView";
import { LoadingState } from "./components/LoadingState";
import { MapErrorState } from "./components/MapErrorState";
import { MobileBottomSheet } from "./components/MobileBottomSheet";
import { RestaurantDetails } from "./components/RestaurantDetails";
import { RestaurantList } from "./components/RestaurantList";
import { SearchInput } from "./components/SearchInput";
import { SortControl } from "./components/SortControl";
import { useCsvData } from "./hooks/useCsvData";
import { useDebouncedValue } from "./hooks/useDebouncedValue";
import { useFilteredRestaurants } from "./hooks/useFilteredRestaurants";
import { useGoogleMaps } from "./hooks/useGoogleMaps";
import { useLocalPreferences } from "./hooks/useLocalPreferences";
import { useSelectedRestaurant } from "./hooks/useSelectedRestaurant";
import { summarizeVisibleRestaurants } from "./lib/validation";
import type { MapViewportBounds, Restaurant } from "./types/restaurant";

const BANGKOK_CENTER = { latitude: 13.7563, longitude: 100.5018 };

export default function App() {
  const csv = useCsvData();
  const maps = useGoogleMaps();
  const preferences = useLocalPreferences();
  const [mapCenter, setMapCenter] = useState(BANGKOK_CENTER);
  const [viewport, setViewport] = useState<MapViewportBounds | null>(null);

  const debouncedFilters = {
    ...preferences.filters,
    search: useDebouncedValue(preferences.filters.search, 180),
  };

  const restaurants = csv.data?.restaurants ?? [];
  const visibleRestaurants = useFilteredRestaurants(
    restaurants,
    debouncedFilters,
    preferences.sortOption,
    viewport,
    mapCenter,
  );
  const { selectedPlaceId, selectedRestaurant, selectRestaurant } = useSelectedRestaurant(restaurants);
  const summary = useMemo(
    () =>
      csv.data
        ? summarizeVisibleRestaurants(csv.data.summary, visibleRestaurants)
        : summarizeVisibleRestaurants(
            {
              totalRows: 0,
              validRestaurants: 0,
              visibleRestaurants: 0,
              invalidRows: 0,
              invalidCoordinateRows: 0,
              missingCoordinateRows: 0,
              duplicateRowsRemoved: 0,
              missingPlaceIds: 0,
              operationalRestaurants: 0,
              temporarilyClosedRestaurants: 0,
              permanentlyClosedRestaurants: 0,
              validationIssues: [],
            },
            visibleRestaurants,
          ),
    [csv.data, visibleRestaurants],
  );

  function selectFromList(restaurant: Restaurant) {
    selectRestaurant(restaurant.placeId);
  }

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto bg-slate-50 p-4">
      <CsvUploader filename={csv.data?.filename ?? ""} onUpload={(file) => void csv.uploadFile(file)} />
      {csv.error ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
          {csv.error}
        </div>
      ) : null}
      <SearchInput
        value={preferences.filters.search}
        onChange={(search) => preferences.setFilters({ ...preferences.filters, search })}
      />
      <FilterPanel
        filters={preferences.filters}
        restaurants={restaurants}
        onChange={preferences.setFilters}
      />
      <SortControl value={preferences.sortOption} onChange={preferences.setSortOption} />
      <label className="flex items-center gap-2 rounded-lg border border-line bg-white p-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={preferences.rememberFilters}
          onChange={(event) => preferences.setRememberFilters(event.target.checked)}
        />
        Remember filters on this device
      </label>
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-ink">{visibleRestaurants.length.toLocaleString()} results</span>
        <span className="text-muted">{restaurants.length.toLocaleString()} valid</span>
      </div>
      <div className="min-h-[360px] flex-1">
        <RestaurantList
          restaurants={visibleRestaurants}
          selectedPlaceId={selectedPlaceId}
          sortOption={preferences.sortOption}
          mapCenter={mapCenter}
          onSelect={selectFromList}
        />
      </div>
      {selectedRestaurant ? (
        <section className="rounded-lg border border-line bg-white p-3 lg:hidden">
          <RestaurantDetails restaurant={selectedRestaurant} />
        </section>
      ) : null}
      <DataSummary summary={summary} />
    </div>
  );

  const mapPanel = (() => {
    if (!maps.apiKey) {
      return (
        <MapErrorState
          title="Google Maps API key required"
          message="Add VITE_GOOGLE_MAPS_API_KEY and VITE_GOOGLE_MAPS_MAP_ID to your environment file, then restart the dev server."
        />
      );
    }
    if (!maps.mapId) {
      return (
        <MapErrorState
          title="Google Map ID required"
          message="Advanced markers require a configured Google Map ID. Add VITE_GOOGLE_MAPS_MAP_ID to your environment file."
        />
      );
    }
    if (maps.loading) return <LoadingState label="Loading Google Maps..." />;
    if (maps.error) return <MapErrorState title="Google Maps failed to load" message={maps.error} />;
    if (!maps.mapsApi) return <LoadingState label="Preparing map..." />;
    return (
      <GoogleMapView
        mapsApi={maps.mapsApi}
        mapId={maps.mapId}
        restaurants={visibleRestaurants}
        selectedRestaurant={selectedRestaurant}
        onSelect={selectRestaurant}
        onViewportChange={setViewport}
        onCenterChange={setMapCenter}
      />
    );
  })();

  return (
    <main className="min-h-screen bg-slate-100 text-ink">
      <div className="hidden h-screen grid-cols-[390px_minmax(0,1fr)] lg:grid">
        <aside className="min-h-0 border-r border-line bg-slate-50">
          <AppHeader />
          {csv.status === "loading" && !csv.data ? (
            <div className="p-4">
              <LoadingState label="Loading CSV..." />
            </div>
          ) : (
            sidebar
          )}
        </aside>
        <section className="relative min-h-0">
          {mapPanel}
          <button
            className="absolute left-4 top-4 z-10 rounded-md bg-white p-2 text-ink shadow-panel"
            type="button"
            aria-label="Sidebar visible"
          >
            <PanelLeftClose aria-hidden="true" size={18} />
          </button>
        </section>
      </div>

      <div className="lg:hidden">
        <div className="h-[calc(100vh-56px)]">{mapPanel}</div>
        <MobileBottomSheet open={preferences.mobileSheetOpen} onOpenChange={preferences.setMobileSheetOpen}>
          {sidebar}
        </MobileBottomSheet>
        <button
          className="fixed left-4 top-4 z-20 rounded-md bg-white p-2 text-ink shadow-panel"
          type="button"
          aria-label="Open restaurant list"
          onClick={() => preferences.setMobileSheetOpen(true)}
        >
          <PanelLeftOpen aria-hidden="true" size={18} />
        </button>
      </div>
    </main>
  );
}
