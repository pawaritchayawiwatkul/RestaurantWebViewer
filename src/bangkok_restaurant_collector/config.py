"""Configuration parsing and fingerprinting."""

from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass
from pathlib import Path

from .models import BoundingBox

DEFAULT_BBOX = BoundingBox(min_lat=13.45, min_lng=100.30, max_lat=13.96, max_lng=100.95)
DEFAULT_INCLUDED_TYPES = ("restaurant",)
DEFAULT_LANGUAGE_CODE = "th"
DEFAULT_REGION_CODE = "TH"


@dataclass(frozen=True)
class AppConfig:
    """Runtime configuration for one collection run."""

    bbox: BoundingBox = DEFAULT_BBOX
    boundary_geojson: Path | None = None
    output: Path = Path("output/bangkok_restaurants.csv")
    cell_size_km: float = 1.5
    overlap_buffer_meters: float = 25.0
    minimum_rating: float = 4.0
    minimum_rating_count: int = 200
    max_subdivision_depth: int = 3
    minimum_cell_size_km: float = 0.1875
    adaptive_subdivision: bool = True
    included_types: tuple[str, ...] = DEFAULT_INCLUDED_TYPES
    language_code: str = DEFAULT_LANGUAGE_CODE
    region_code: str = DEFAULT_REGION_CODE
    request_delay_seconds: float = 0.2
    timeout_seconds: float = 30.0
    maximum_attempts: int = 5
    save_raw_responses: bool = False
    fetch_missing_details: bool = False
    retry_failed_cells: bool = False
    max_api_requests: int | None = None

    @property
    def output_dir(self) -> Path:
        """Directory that contains all run artifacts."""
        return self.output.parent

    @property
    def checkpoint_path(self) -> Path:
        """Progress checkpoint path."""
        return self.output.parent / "progress.json"

    @property
    def raw_responses_path(self) -> Path:
        """Raw response audit JSONL path."""
        return self.output.parent / "raw_responses.jsonl"

    @property
    def saturated_cells_path(self) -> Path:
        """Saturated-cell report path."""
        return self.output.parent / "saturated_cells.csv"

    def fingerprint(self, boundary_digest: str | None = None) -> str:
        """Return a stable fingerprint for values that affect search results."""
        payload = {
            "bbox": self.bbox.as_tuple(),
            "boundary_geojson": str(self.boundary_geojson) if self.boundary_geojson else None,
            "boundary_digest": boundary_digest,
            "cell_size_km": self.cell_size_km,
            "overlap_buffer_meters": self.overlap_buffer_meters,
            "minimum_rating": self.minimum_rating,
            "minimum_rating_count": self.minimum_rating_count,
            "max_subdivision_depth": self.max_subdivision_depth,
            "minimum_cell_size_km": self.minimum_cell_size_km,
            "adaptive_subdivision": self.adaptive_subdivision,
            "included_types": self.included_types,
            "language_code": self.language_code,
            "region_code": self.region_code,
        }
        encoded = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
        return hashlib.sha256(encoded).hexdigest()


def parse_bbox(value: str) -> BoundingBox:
    """Parse MIN_LAT,MIN_LNG,MAX_LAT,MAX_LNG into a bounding box."""
    parts = [part.strip() for part in value.split(",")]
    if len(parts) != 4:
        raise ValueError("--bbox must be MIN_LAT,MIN_LNG,MAX_LAT,MAX_LNG")
    min_lat, min_lng, max_lat, max_lng = (float(part) for part in parts)
    if min_lat >= max_lat or min_lng >= max_lng:
        raise ValueError("--bbox minimums must be smaller than maximums")
    return BoundingBox(min_lat=min_lat, min_lng=min_lng, max_lat=max_lat, max_lng=max_lng)


def config_as_log_dict(config: AppConfig) -> dict[str, object]:
    """Return a redacted, human-readable config mapping."""
    data = asdict(config)
    data["bbox"] = config.bbox.as_tuple()
    data["output"] = str(config.output)
    data["boundary_geojson"] = str(config.boundary_geojson) if config.boundary_geojson else None
    return data
