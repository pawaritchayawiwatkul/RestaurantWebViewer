import { MarkerClusterer } from "@googlemaps/markerclusterer";
import { createRoot, type Root } from "react-dom/client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MapViewportBounds, Restaurant } from "../types/restaurant";
import { RestaurantDetails } from "./RestaurantDetails";

const BANGKOK = { lat: 13.7563, lng: 100.5018 };
const DEFAULT_ZOOM = 11;
const MAX_AUTO_ZOOM = 16;

type AdvancedMarker = google.maps.marker.AdvancedMarkerElement;
type ClusterMarker = google.maps.Marker | AdvancedMarker;

function ratingBucket(restaurant: Restaurant) {
  if (restaurant.rating === null) return "neutral";
  if (restaurant.rating >= 4.8) return "highest";
  if (restaurant.rating >= 4.5) return "strong";
  return "standard";
}

function createMarkerContent(restaurant: Restaurant, selected: boolean): HTMLElement {
  const bucket = ratingBucket(restaurant);
  const button = document.createElement("button");
  button.type = "button";
  button.className = `restaurant-marker marker-${bucket}${selected ? " marker-selected" : ""}`;
  button.title = restaurant.name;
  button.setAttribute("aria-label", `${restaurant.name}${restaurant.rating ? ` rated ${restaurant.rating}` : ""}`);
  const rating = restaurant.rating === null ? "?" : restaurant.rating.toFixed(1);
  button.textContent = `${rating} ★`;
  return button;
}

function fitRestaurants(map: google.maps.Map, restaurants: Restaurant[]) {
  if (!restaurants.length) return;
  const bounds = new google.maps.LatLngBounds();
  restaurants.forEach((restaurant) => bounds.extend({ lat: restaurant.latitude, lng: restaurant.longitude }));
  map.fitBounds(bounds, 48);
  google.maps.event.addListenerOnce(map, "idle", () => {
    if ((map.getZoom() ?? DEFAULT_ZOOM) > MAX_AUTO_ZOOM) map.setZoom(MAX_AUTO_ZOOM);
  });
}

function readBounds(map: google.maps.Map): MapViewportBounds | null {
  const bounds = map.getBounds();
  if (!bounds) return null;
  const northEast = bounds.getNorthEast();
  const southWest = bounds.getSouthWest();
  return {
    north: northEast.lat(),
    east: northEast.lng(),
    south: southWest.lat(),
    west: southWest.lng(),
  };
}

export function GoogleMapView({
  mapsApi,
  mapId,
  restaurants,
  selectedRestaurant,
  onSelect,
  onViewportChange,
  onCenterChange,
}: {
  mapsApi: typeof google;
  mapId: string;
  restaurants: Restaurant[];
  selectedRestaurant: Restaurant | null;
  onSelect: (placeId: string | null) => void;
  onViewportChange: (bounds: MapViewportBounds | null) => void;
  onCenterChange: (center: { latitude: number; longitude: number }) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const infoWindowRootRef = useRef<Root | null>(null);
  const markerByIdRef = useRef(new Map<string, AdvancedMarker>());
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const idleListenerRef = useRef<google.maps.MapsEventListener | null>(null);
  const restaurantsRef = useRef<Restaurant[]>([]);
  const photoByPlaceIdRef = useRef(new Map<string, string>());
  const [mapReady, setMapReady] = useState(false);
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string>("");

  restaurantsRef.current = restaurants;

  const restaurantSetKey = useMemo(
    () =>
      restaurants
        .map((restaurant) => restaurant.placeId)
        .sort()
        .join("|"),
    [restaurants],
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new mapsApi.maps.Map(containerRef.current, {
      center: BANGKOK,
      zoom: DEFAULT_ZOOM,
      mapId,
      clickableIcons: false,
      fullscreenControl: false,
      streetViewControl: false,
      mapTypeControl: false,
    });
    mapRef.current = map;
    const markersForCleanup = markerByIdRef.current;
    infoWindowRef.current = new mapsApi.maps.InfoWindow({ maxWidth: 340 });
    infoWindowRef.current.addListener("closeclick", () => onSelect(null));
    idleListenerRef.current = map.addListener("idle", () => {
      const center = map.getCenter();
      if (center) onCenterChange({ latitude: center.lat(), longitude: center.lng() });
      window.setTimeout(() => onViewportChange(readBounds(map)), 120);
    });
    setMapReady(true);
    return () => {
      idleListenerRef.current?.remove();
      infoWindowRootRef.current?.unmount();
      infoWindowRef.current?.close();
      clustererRef.current?.clearMarkers();
      markersForCleanup.forEach((marker) => {
        marker.map = null;
      });
      markersForCleanup.clear();
      mapRef.current = null;
    };
  }, [mapId, mapsApi.maps, onCenterChange, onSelect, onViewportChange]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedRestaurant || selectedRestaurant.hasGeneratedPlaceId) {
      setSelectedPhotoUrl("");
      return;
    }

    const cachedPhoto = photoByPlaceIdRef.current.get(selectedRestaurant.placeId);
    if (cachedPhoto) {
      setSelectedPhotoUrl(cachedPhoto);
      return;
    }

    let cancelled = false;
    const service = new google.maps.places.PlacesService(map);
    service.getDetails(
      {
        placeId: selectedRestaurant.placeId,
        fields: ["photos"],
      },
      (place, status) => {
        if (cancelled) return;
        if (status !== google.maps.places.PlacesServiceStatus.OK || !place?.photos?.length) {
          setSelectedPhotoUrl("");
          return;
        }
        const url = place.photos[0].getUrl({ maxWidth: 720, maxHeight: 420 });
        photoByPlaceIdRef.current.set(selectedRestaurant.placeId, url);
        setSelectedPhotoUrl(url);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [selectedRestaurant]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const markerRestaurants = restaurantsRef.current;

    clustererRef.current?.clearMarkers();
    markerByIdRef.current.forEach((marker) => {
      marker.map = null;
    });
    markerByIdRef.current.clear();

    const markers = markerRestaurants.map((restaurant) => {
      const marker = new google.maps.marker.AdvancedMarkerElement({
        map,
        position: { lat: restaurant.latitude, lng: restaurant.longitude },
        title: restaurant.name,
        content: createMarkerContent(restaurant, false),
        zIndex: Math.round((restaurant.rating ?? 0) * 100),
      });
      marker.addListener("click", () => onSelect(restaurant.placeId));
      markerByIdRef.current.set(restaurant.placeId, marker);
      return marker;
    });

    clustererRef.current = new MarkerClusterer({
      map,
      markers,
      onClusterClick: (_event, cluster, clusterMap) => {
        const bounds = new google.maps.LatLngBounds();
        cluster.markers?.forEach((marker) => {
          const clusterMarker = marker as ClusterMarker;
          const position =
            "position" in clusterMarker
              ? clusterMarker.position
              : "getPosition" in clusterMarker
                ? clusterMarker.getPosition()
                : null;
          if (position) bounds.extend(position);
        });
        clusterMap.fitBounds(bounds);
      },
    });

    fitRestaurants(map, markerRestaurants);
  }, [mapReady, onSelect, restaurantSetKey]);

  useEffect(() => {
    const map = mapRef.current;
    const infoWindow = infoWindowRef.current;
    if (!map || !infoWindow) return;
    const visibleRestaurants = restaurantsRef.current;

    markerByIdRef.current.forEach((marker, placeId) => {
      const restaurant = visibleRestaurants.find((item) => item.placeId === placeId);
      if (!restaurant) return;
      const selected = placeId === selectedRestaurant?.placeId;
      marker.content = createMarkerContent(restaurant, selected);
      marker.zIndex = selected ? 1000 : Math.round((restaurant.rating ?? 0) * 100);
    });

    if (!selectedRestaurant) {
      infoWindow.close();
      return;
    }

    const marker = markerByIdRef.current.get(selectedRestaurant.placeId);
    if (!marker) return;
    const content = document.createElement("div");
    content.className = "max-w-[320px] p-1";
    infoWindowRootRef.current?.unmount();
    infoWindowRootRef.current = createRoot(content);
    infoWindowRootRef.current.render(
      <RestaurantDetails restaurant={selectedRestaurant} photoUrl={selectedPhotoUrl} />,
    );
    infoWindow.setContent(content);
    infoWindow.open({ map, anchor: marker });
    map.panTo({ lat: selectedRestaurant.latitude, lng: selectedRestaurant.longitude });

    window.setTimeout(() => {
      document.querySelector(`[data-place-id="${CSS.escape(selectedRestaurant.placeId)}"]`)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
  }, [selectedPhotoUrl, selectedRestaurant]);

  return <div ref={containerRef} className="h-full min-h-[520px] w-full" aria-label="Restaurant map" />;
}
