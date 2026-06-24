import json

from bangkok_restaurant_collector.boundary import Boundary
from bangkok_restaurant_collector.models import BoundingBox


def test_boundary_containment_bbox() -> None:
    boundary = Boundary(BoundingBox(0, 0, 1, 1))
    assert boundary.contains(0.5, 0.5)
    assert not boundary.contains(2, 0.5)


def test_geojson_polygon_support(tmp_path) -> None:
    path = tmp_path / "poly.geojson"
    path.write_text(
        json.dumps(
            {
                "type": "Polygon",
                "coordinates": [[(0, 0), (1, 0), (1, 1), (0, 1), (0, 0)]],
            }
        )
    )
    boundary = Boundary.from_geojson(path, BoundingBox(-1, -1, 2, 2))
    assert boundary.contains(0.5, 0.5)
    assert not boundary.contains(1.5, 1.5)


def test_geojson_multipolygon_support(tmp_path) -> None:
    path = tmp_path / "multi.geojson"
    path.write_text(
        json.dumps(
            {
                "type": "MultiPolygon",
                "coordinates": [
                    [[(0, 0), (1, 0), (1, 1), (0, 1), (0, 0)]],
                    [[(2, 2), (3, 2), (3, 3), (2, 3), (2, 2)]],
                ],
            }
        )
    )
    boundary = Boundary.from_geojson(path, BoundingBox(-1, -1, 4, 4))
    assert boundary.contains(2.5, 2.5)
    assert not boundary.contains(1.5, 1.5)
