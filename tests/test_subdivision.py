import httpx

from bangkok_restaurant_collector.boundary import Boundary
from bangkok_restaurant_collector.config import AppConfig
from bangkok_restaurant_collector.models import BoundingBox
from bangkok_restaurant_collector.pipeline import CollectorPipeline
from bangkok_restaurant_collector.places_client import PlacesClient


def _places(count: int):
    return [
        {
            "id": f"p{i}",
            "displayName": {"text": f"Place {i}"},
            "location": {"latitude": 0.005, "longitude": 0.005},
            "rating": 4.5,
            "userRatingCount": 1200,
            "businessStatus": "OPERATIONAL",
        }
        for i in range(count)
    ]


def test_saturated_cell_subdivision(tmp_path) -> None:
    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        return httpx.Response(200, json={"places": _places(20 if calls["count"] == 1 else 0)})

    config = AppConfig(bbox=BoundingBox(0, 0, 0.005, 0.005), output=tmp_path / "out.csv", cell_size_km=1.5, request_delay_seconds=0, max_subdivision_depth=1)
    client = PlacesClient("key", config, client=httpx.Client(transport=httpx.MockTransport(handler)))
    pipeline = CollectorPipeline(config, api_key="key", boundary=Boundary(config.bbox), client=client)
    summary = pipeline.run()
    assert summary.child_cells_created == 4
    assert summary.successful_cells == 5


def test_maximum_subdivision_depth_records_saturation(tmp_path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"places": _places(20)})

    config = AppConfig(bbox=BoundingBox(0, 0, 0.005, 0.005), output=tmp_path / "out.csv", cell_size_km=1.5, request_delay_seconds=0, max_subdivision_depth=0)
    client = PlacesClient("key", config, client=httpx.Client(transport=httpx.MockTransport(handler)))
    pipeline = CollectorPipeline(config, api_key="key", boundary=Boundary(config.bbox), client=client)
    summary = pipeline.run()
    assert summary.saturated_cells == 1
    assert (tmp_path / "saturated_cells.csv").exists()
