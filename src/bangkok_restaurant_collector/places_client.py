"""Google Places API (New) client."""

from __future__ import annotations

import json
import random
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx

from .config import AppConfig
from .models import GridCell

NEARBY_ENDPOINT = "https://places.googleapis.com/v1/places:searchNearby"
DETAILS_ENDPOINT = "https://places.googleapis.com/v1/places/{place_id}"
NEARBY_FIELD_MASK = (
    "places.id,"
    "places.displayName,"
    "places.formattedAddress,"
    "places.location,"
    "places.rating,"
    "places.userRatingCount,"
    "places.primaryType,"
    "places.types,"
    "places.businessStatus,"
    "places.nationalPhoneNumber,"
    "places.internationalPhoneNumber,"
    "places.websiteUri,"
    "places.googleMapsUri,"
    "places.priceLevel,"
    "places.priceRange"
)
RETRY_STATUS_CODES = {429, 500, 502, 503, 504}


class PlacesApiError(RuntimeError):
    """Raised for permanent Google Places API errors."""


@dataclass
class NearbyResponse:
    """Parsed Nearby Search response."""

    places: list[dict[str, Any]]
    status_code: int
    raw: dict[str, Any]


class PlacesClient:
    """HTTP client for official Google Places API (New)."""

    def __init__(self, api_key: str, config: AppConfig, *, client: httpx.Client | None = None) -> None:
        if not api_key:
            raise ValueError("GOOGLE_MAPS_API_KEY is required")
        self._api_key = api_key
        self._config = config
        self._client = client or httpx.Client(timeout=config.timeout_seconds)

    def search_nearby(self, cell: GridCell) -> NearbyResponse:
        """Call Nearby Search for a grid cell with retries."""
        radius = cell.radius_meters(self._config.overlap_buffer_meters)
        body = {
            "includedTypes": list(self._config.included_types),
            "maxResultCount": 20,
            "rankPreference": "POPULARITY",
            "languageCode": self._config.language_code,
            "regionCode": self._config.region_code,
            "locationRestriction": {
                "circle": {
                    "center": {"latitude": cell.center_lat, "longitude": cell.center_lng},
                    "radius": radius,
                }
            },
        }
        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": self._api_key,
            "X-Goog-FieldMask": NEARBY_FIELD_MASK,
        }
        response = self._request_with_retries("POST", NEARBY_ENDPOINT, headers=headers, json_body=body)
        raw = _parse_response_json(response)
        return NearbyResponse(places=list(raw.get("places", [])), status_code=response.status_code, raw=raw)

    def fetch_missing_details(self, place_id: str, missing_fields: list[str]) -> dict[str, Any]:
        """Fetch only missing low-cost detail fields when explicitly enabled."""
        if not missing_fields:
            return {}
        field_mask = ",".join(sorted(set(missing_fields)))
        headers = {"X-Goog-Api-Key": self._api_key, "X-Goog-FieldMask": field_mask}
        response = self._request_with_retries(
            "GET",
            DETAILS_ENDPOINT.format(place_id=place_id),
            headers=headers,
            json_body=None,
        )
        return _parse_response_json(response)

    def _request_with_retries(
        self,
        method: str,
        url: str,
        *,
        headers: dict[str, str],
        json_body: dict[str, Any] | None,
    ) -> httpx.Response:
        last_error: Exception | None = None
        for attempt in range(1, self._config.maximum_attempts + 1):
            try:
                response = self._client.request(method, url, headers=headers, json=json_body)
                if response.status_code < 400:
                    return response
                if response.status_code not in RETRY_STATUS_CODES:
                    raise PlacesApiError(_format_api_error(response))
                last_error = PlacesApiError(_format_api_error(response))
                retry_after = _retry_after_seconds(response)
            except (httpx.TimeoutException, httpx.ConnectError, httpx.NetworkError) as exc:
                last_error = exc
                retry_after = None

            if attempt >= self._config.maximum_attempts:
                break
            delay = retry_after if retry_after is not None else min(60.0, (2 ** (attempt - 1)) + random.uniform(0, 0.5))
            time.sleep(delay)

        raise PlacesApiError(str(last_error) if last_error else "Google Places API request failed")


class RawResponseWriter:
    """Append-only JSONL audit writer for API responses."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._handle = self.path.open("a", encoding="utf-8")

    def write(self, cell: GridCell, radius: float, response: NearbyResponse) -> None:
        """Append and flush a raw response record."""
        record = {
            "cell_id": cell.cell_id,
            "requested_center": {"latitude": cell.center_lat, "longitude": cell.center_lng},
            "requested_radius": radius,
            "http_status": response.status_code,
            "retrieval_timestamp": datetime.now(timezone.utc).isoformat(),
            "api_response": response.raw,
        }
        self._handle.write(json.dumps(record, ensure_ascii=False) + "\n")
        self._handle.flush()

    def close(self) -> None:
        """Close the underlying file handle."""
        self._handle.close()


def _parse_response_json(response: httpx.Response) -> dict[str, Any]:
    try:
        data = response.json()
    except json.JSONDecodeError as exc:
        raise PlacesApiError(f"Google Places API returned malformed JSON with HTTP {response.status_code}") from exc
    if not isinstance(data, dict):
        raise PlacesApiError("Google Places API returned a non-object JSON response")
    return data


def _format_api_error(response: httpx.Response) -> str:
    try:
        data = response.json()
    except json.JSONDecodeError:
        return f"Google Places API HTTP {response.status_code}: {response.text[:300]}"
    error = data.get("error") if isinstance(data, dict) else None
    if isinstance(error, dict):
        message = error.get("message") or "unknown error"
        status = error.get("status") or response.status_code
        return f"Google Places API HTTP {response.status_code} ({status}): {message}"
    return f"Google Places API HTTP {response.status_code}: {response.text[:300]}"


def _retry_after_seconds(response: httpx.Response) -> float | None:
    value = response.headers.get("Retry-After")
    if not value:
        return None
    try:
        return max(0.0, float(value))
    except ValueError:
        return None
