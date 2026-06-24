import { Loader } from "@googlemaps/js-api-loader";

let loaderPromise: Promise<typeof google> | null = null;

export function getGoogleMapsConfig() {
  return {
    apiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined,
    mapId: import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined,
  };
}

export function loadGoogleMaps(): Promise<typeof google> {
  const { apiKey } = getGoogleMapsConfig();
  if (!apiKey) {
    return Promise.reject(new Error("Missing Google Maps API key."));
  }
  if (!loaderPromise) {
    const loader = new Loader({
      apiKey,
      version: "weekly",
      libraries: ["marker", "places"],
    });
    loaderPromise = loader.load();
  }
  return loaderPromise;
}
