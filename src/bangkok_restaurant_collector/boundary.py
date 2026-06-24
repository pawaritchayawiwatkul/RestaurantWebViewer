"""Bounding-box and GeoJSON boundary support."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from .models import BoundingBox, GridCell


class Boundary:
    """Search boundary backed by a bbox or GeoJSON polygons."""

    def __init__(self, bbox: BoundingBox, polygons: list[list[list[tuple[float, float]]]] | None = None) -> None:
        self.bbox = bbox
        self.polygons = polygons or []

    @classmethod
    def from_geojson(cls, path: Path, fallback_bbox: BoundingBox) -> "Boundary":
        """Load Polygon and MultiPolygon geometries from GeoJSON."""
        data = json.loads(path.read_text(encoding="utf-8"))
        polygons: list[list[list[tuple[float, float]]]] = []

        def add_geometry(geometry: dict[str, Any]) -> None:
            geom_type = geometry.get("type")
            coords = geometry.get("coordinates")
            if geom_type == "Polygon":
                polygons.append(_parse_polygon(coords))
            elif geom_type == "MultiPolygon":
                for polygon_coords in coords or []:
                    polygons.append(_parse_polygon(polygon_coords))

        if data.get("type") == "FeatureCollection":
            for feature in data.get("features", []):
                geometry = feature.get("geometry") or {}
                add_geometry(geometry)
        elif data.get("type") == "Feature":
            add_geometry(data.get("geometry") or {})
        else:
            add_geometry(data)

        if not polygons:
            raise ValueError("GeoJSON boundary must contain Polygon or MultiPolygon geometry")
        return cls(bbox=fallback_bbox, polygons=polygons)

    def digest(self, path: Path | None = None) -> str | None:
        """Return a stable digest for the boundary file when present."""
        if path is None:
            return None
        return hashlib.sha256(path.read_bytes()).hexdigest()

    def contains(self, lat: float, lng: float) -> bool:
        """Return true when a point is inside the configured boundary."""
        if not self.bbox.contains(lat, lng):
            return False
        if not self.polygons:
            return True
        return any(_point_in_polygon(lng, lat, polygon) for polygon in self.polygons)

    def cell_intersects(self, cell: GridCell) -> bool:
        """Return true when a cell center or search area intersects the boundary."""
        corners = [
            (cell.min_lat, cell.min_lng),
            (cell.min_lat, cell.max_lng),
            (cell.max_lat, cell.min_lng),
            (cell.max_lat, cell.max_lng),
            (cell.center_lat, cell.center_lng),
        ]
        if any(self.contains(lat, lng) for lat, lng in corners):
            return True
        if not self.polygons:
            return _bbox_intersects(self.bbox, BoundingBox(cell.min_lat, cell.min_lng, cell.max_lat, cell.max_lng))
        cell_box = BoundingBox(cell.min_lat, cell.min_lng, cell.max_lat, cell.max_lng)
        for polygon in self.polygons:
            for ring in polygon[:1]:
                if any(cell_box.contains(lat, lng) for lng, lat in ring):
                    return True
        return False


def _parse_polygon(coords: Any) -> list[list[tuple[float, float]]]:
    return [[(float(lng), float(lat)) for lng, lat in ring] for ring in coords or []]


def _point_in_polygon(x: float, y: float, polygon: list[list[tuple[float, float]]]) -> bool:
    if not polygon or not _point_in_ring(x, y, polygon[0]):
        return False
    return not any(_point_in_ring(x, y, hole) for hole in polygon[1:])


def _point_in_ring(x: float, y: float, ring: list[tuple[float, float]]) -> bool:
    inside = False
    j = len(ring) - 1
    for i, (xi, yi) in enumerate(ring):
        xj, yj = ring[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def _bbox_intersects(left: BoundingBox, right: BoundingBox) -> bool:
    return not (
        right.min_lng > left.max_lng
        or right.max_lng < left.min_lng
        or right.min_lat > left.max_lat
        or right.max_lat < left.min_lat
    )
