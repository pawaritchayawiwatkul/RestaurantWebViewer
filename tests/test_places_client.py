import httpx
import pytest

from bangkok_restaurant_collector.config import AppConfig
from bangkok_restaurant_collector.models import BoundingBox, GridCell
from bangkok_restaurant_collector.places_client import NEARBY_FIELD_MASK, PlacesApiError, PlacesClient


def test_field_mask_includes_price_range() -> None:
    assert "places.priceRange" in NEARBY_FIELD_MASK


def test_retry_behavior_for_429_and_server_errors(monkeypatch) -> None:
    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        if calls["count"] == 1:
            return httpx.Response(429, json={"error": {"message": "quota"}}, headers={"Retry-After": "0"})
        if calls["count"] == 2:
            return httpx.Response(503, json={"error": {"message": "busy"}})
        return httpx.Response(200, json={"places": []})

    monkeypatch.setattr("time.sleep", lambda _: None)
    client = PlacesClient("key", AppConfig(bbox=BoundingBox(0, 0, 1, 1), maximum_attempts=3), client=httpx.Client(transport=httpx.MockTransport(handler)))
    response = client.search_nearby(GridCell("c", 0, 1, 0, 1, 0.5, 0.5, 1.5))
    assert response.places == []
    assert calls["count"] == 3


def test_no_retry_for_invalid_400_responses() -> None:
    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        assert request.headers["X-Goog-FieldMask"] == NEARBY_FIELD_MASK
        return httpx.Response(400, json={"error": {"message": "bad request"}})

    client = PlacesClient("key", AppConfig(bbox=BoundingBox(0, 0, 1, 1), maximum_attempts=5), client=httpx.Client(transport=httpx.MockTransport(handler)))
    with pytest.raises(PlacesApiError):
        client.search_nearby(GridCell("c", 0, 1, 0, 1, 0.5, 0.5, 1.5))
    assert calls["count"] == 1
