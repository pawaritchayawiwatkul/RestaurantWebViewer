"""Grid generation for Bangkok search cells."""

from __future__ import annotations

import math

from .models import BoundingBox, GridCell

KM_PER_DEGREE_LAT = 110.574
KM_PER_DEGREE_LNG_AT_EQUATOR = 111.320


def latitude_step_degrees(cell_size_km: float) -> float:
    """Return latitude degrees for the requested cell size."""
    return cell_size_km / KM_PER_DEGREE_LAT


def longitude_step_degrees(cell_size_km: float, latitude: float) -> float:
    """Return longitude degrees for the requested cell size at a latitude."""
    km_per_degree = KM_PER_DEGREE_LNG_AT_EQUATOR * math.cos(math.radians(latitude))
    if km_per_degree <= 0:
        raise ValueError("longitude step is undefined at this latitude")
    return cell_size_km / km_per_degree


def generate_grid(bbox: BoundingBox, cell_size_km: float) -> list[GridCell]:
    """Generate deterministic grid cells that cover a bounding box."""
    cells: list[GridCell] = []
    lat_step = latitude_step_degrees(cell_size_km)
    row = 0
    min_lat = bbox.min_lat
    while min_lat < bbox.max_lat:
        max_lat = min(min_lat + lat_step, bbox.max_lat)
        center_lat = (min_lat + max_lat) / 2.0
        lng_step = longitude_step_degrees(cell_size_km, center_lat)
        col = 0
        min_lng = bbox.min_lng
        while min_lng < bbox.max_lng:
            max_lng = min(min_lng + lng_step, bbox.max_lng)
            center_lng = (min_lng + max_lng) / 2.0
            cell_id = f"d0-r{row:04d}-c{col:04d}"
            cells.append(
                GridCell(
                    cell_id=cell_id,
                    min_lat=min_lat,
                    max_lat=max_lat,
                    min_lng=min_lng,
                    max_lng=max_lng,
                    center_lat=center_lat,
                    center_lng=center_lng,
                    width_km=cell_size_km,
                    depth=0,
                )
            )
            min_lng = max_lng
            col += 1
        min_lat = max_lat
        row += 1
    return cells
