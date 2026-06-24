import httpx

from bangkok_restaurant_collector.boundary import Boundary
from bangkok_restaurant_collector.config import AppConfig
from bangkok_restaurant_collector.models import BoundingBox
from bangkok_restaurant_collector.pipeline import CollectorPipeline
from bangkok_restaurant_collector.places_client import PlacesClient


def test_resume_behavior_skips_completed_cells(tmp_path) -> None:
    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        return httpx.Response(200, json={"places": []})

    config = AppConfig(bbox=BoundingBox(0, 0, 0.005, 0.005), output=tmp_path / "out.csv", cell_size_km=1.5, request_delay_seconds=0)
    client = PlacesClient("key", config, client=httpx.Client(transport=httpx.MockTransport(handler)))
    CollectorPipeline(config, api_key="key", boundary=Boundary(config.bbox), client=client).run()
    client2 = PlacesClient("key", config, client=httpx.Client(transport=httpx.MockTransport(handler)))
    CollectorPipeline(config, api_key="key", boundary=Boundary(config.bbox), client=client2).run()
    assert calls["count"] == 1


def test_request_limit_stopping(tmp_path) -> None:
    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        return httpx.Response(200, json={"places": []})

    config = AppConfig(bbox=BoundingBox(0, 0, 0.03, 0.03), output=tmp_path / "out.csv", cell_size_km=1.5, request_delay_seconds=0, max_api_requests=1)
    client = PlacesClient("key", config, client=httpx.Client(transport=httpx.MockTransport(handler)))
    summary = CollectorPipeline(config, api_key="key", boundary=Boundary(config.bbox), client=client).run()
    assert summary.api_requests_made == 1
    assert calls["count"] == 1
