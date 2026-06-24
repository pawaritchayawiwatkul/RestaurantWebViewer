import { useEffect, useState } from "react";
import { getGoogleMapsConfig, loadGoogleMaps } from "../lib/googleMaps";

export function useGoogleMaps() {
  const [{ apiKey, mapId }] = useState(getGoogleMapsConfig);
  const [mapsApi, setMapsApi] = useState<typeof google | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(apiKey && mapId));

  useEffect(() => {
    let cancelled = false;
    if (!apiKey || !mapId) {
      setLoading(false);
      return;
    }

    loadGoogleMaps()
      .then((api) => {
        if (!cancelled) setMapsApi(api);
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Google Maps failed to load.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey, mapId]);

  return { mapsApi, loading, error, apiKey, mapId };
}
