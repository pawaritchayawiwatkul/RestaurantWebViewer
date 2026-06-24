"""Typed data models for collection, filtering, and progress."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any


@dataclass(frozen=True)
class BoundingBox:
    """Latitude/longitude bounding box."""

    min_lat: float
    min_lng: float
    max_lat: float
    max_lng: float

    def contains(self, lat: float, lng: float) -> bool:
        """Return true when the point is inside the box, including edges."""
        return self.min_lat <= lat <= self.max_lat and self.min_lng <= lng <= self.max_lng

    def as_tuple(self) -> tuple[float, float, float, float]:
        """Return the bbox as a stable tuple."""
        return (self.min_lat, self.min_lng, self.max_lat, self.max_lng)


@dataclass(frozen=True)
class GridCell:
    """A deterministic square search cell."""

    cell_id: str
    min_lat: float
    max_lat: float
    min_lng: float
    max_lng: float
    center_lat: float
    center_lng: float
    width_km: float
    depth: int = 0

    def radius_meters(self, overlap_buffer_meters: float) -> float:
        """Return a circular radius that covers all four cell corners."""
        return (2**0.5 * self.width_km * 1000.0 / 2.0) + overlap_buffer_meters

    def subdivide(self) -> list["GridCell"]:
        """Split the cell into four deterministic children."""
        mid_lat = (self.min_lat + self.max_lat) / 2.0
        mid_lng = (self.min_lng + self.max_lng) / 2.0
        bounds = [
            (self.min_lat, mid_lat, self.min_lng, mid_lng, "sw"),
            (self.min_lat, mid_lat, mid_lng, self.max_lng, "se"),
            (mid_lat, self.max_lat, self.min_lng, mid_lng, "nw"),
            (mid_lat, self.max_lat, mid_lng, self.max_lng, "ne"),
        ]
        children: list[GridCell] = []
        for min_lat, max_lat, min_lng, max_lng, suffix in bounds:
            children.append(
                GridCell(
                    cell_id=f"{self.cell_id}.{suffix}",
                    min_lat=min_lat,
                    max_lat=max_lat,
                    min_lng=min_lng,
                    max_lng=max_lng,
                    center_lat=(min_lat + max_lat) / 2.0,
                    center_lng=(min_lng + max_lng) / 2.0,
                    width_km=self.width_km / 2.0,
                    depth=self.depth + 1,
                )
            )
        return children


@dataclass
class Restaurant:
    """Normalized restaurant record stored in the CSV."""

    place_id: str
    name: str | None
    formatted_address: str | None
    latitude: float
    longitude: float
    rating: float
    user_ratings_total: int
    primary_type: str | None = None
    types: list[str] = field(default_factory=list)
    business_status: str | None = None
    national_phone_number: str | None = None
    international_phone_number: str | None = None
    website_uri: str | None = None
    google_maps_uri: str | None = None
    price_level: str | None = None
    price_range: str | None = None
    price_range_start_amount: float | None = None
    price_range_end_amount: float | None = None
    price_range_currency_code: str | None = None
    source_cell_ids: set[str] = field(default_factory=set)
    first_seen_at_utc: datetime | None = None
    last_seen_at_utc: datetime | None = None

    def to_row(self) -> dict[str, Any]:
        """Convert the restaurant to a CSV/DataFrame row."""
        return {
            "place_id": self.place_id,
            "name": self.name,
            "formatted_address": self.formatted_address,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "rating": self.rating,
            "user_ratings_total": self.user_ratings_total,
            "primary_type": self.primary_type,
            "types": ";".join(sorted(set(self.types))),
            "business_status": self.business_status,
            "national_phone_number": self.national_phone_number,
            "international_phone_number": self.international_phone_number,
            "website_uri": self.website_uri,
            "google_maps_uri": self.google_maps_uri,
            "price_level": self.price_level,
            "price_range": self.price_range,
            "price_range_start_amount": self.price_range_start_amount,
            "price_range_end_amount": self.price_range_end_amount,
            "price_range_currency_code": self.price_range_currency_code,
            "source_cell_ids": ";".join(sorted(self.source_cell_ids)),
            "first_seen_at_utc": self.first_seen_at_utc.isoformat() if self.first_seen_at_utc else None,
            "last_seen_at_utc": self.last_seen_at_utc.isoformat() if self.last_seen_at_utc else None,
        }


@dataclass
class FilterStats:
    """Counters for one cell's filtering results."""

    returned: int = 0
    missing_required_fields: int = 0
    outside_boundary: int = 0
    below_rating_threshold: int = 0
    below_rating_count_threshold: int = 0
    permanently_closed: int = 0
    duplicated: int = 0
    accepted: int = 0
