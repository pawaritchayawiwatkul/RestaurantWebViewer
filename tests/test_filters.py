from datetime import datetime, timezone

from bangkok_restaurant_collector.boundary import Boundary
from bangkok_restaurant_collector.filters import parse_and_filter_places
from bangkok_restaurant_collector.models import BoundingBox


def _place(**overrides):
    place = {
        "id": "abc",
        "displayName": {"text": "ร้านอาหาร"},
        "location": {"latitude": 13.7, "longitude": 100.5},
        "rating": 4.5,
        "userRatingCount": 1200,
        "businessStatus": "OPERATIONAL",
    }
    place.update(overrides)
    return place


def test_rating_filtering() -> None:
    restaurants, stats = parse_and_filter_places(
        [_place(rating=3.9)],
        boundary=Boundary(BoundingBox(13, 100, 14, 101)),
        cell_id="c",
        minimum_rating=4.0,
        minimum_rating_count=200,
        now_utc=datetime.now(timezone.utc),
    )
    assert restaurants == []
    assert stats.below_rating_threshold == 1


def test_rating_count_filtering() -> None:
    restaurants, stats = parse_and_filter_places(
        [_place(userRatingCount=199)],
        boundary=Boundary(BoundingBox(13, 100, 14, 101)),
        cell_id="c",
        minimum_rating=4.0,
        minimum_rating_count=200,
        now_utc=datetime.now(timezone.utc),
    )
    assert restaurants == []
    assert stats.below_rating_count_threshold == 1


def test_permanently_closed_filtering() -> None:
    restaurants, stats = parse_and_filter_places(
        [_place(businessStatus="CLOSED_PERMANENTLY")],
        boundary=Boundary(BoundingBox(13, 100, 14, 101)),
        cell_id="c",
        minimum_rating=4.0,
        minimum_rating_count=200,
        now_utc=datetime.now(timezone.utc),
    )
    assert restaurants == []
    assert stats.permanently_closed == 1


def test_price_range_parsing() -> None:
    restaurants, stats = parse_and_filter_places(
        [
            _place(
                priceRange={
                    "startPrice": {"currencyCode": "THB", "units": "200"},
                    "endPrice": {"currencyCode": "THB", "units": "500", "nanos": 500000000},
                }
            )
        ],
        boundary=Boundary(BoundingBox(13, 100, 14, 101)),
        cell_id="c",
        minimum_rating=4.0,
        minimum_rating_count=200,
        now_utc=datetime.now(timezone.utc),
    )
    assert stats.accepted == 1
    assert restaurants[0].price_range == "THB 200-500.5"
    assert restaurants[0].price_range_start_amount == 200
    assert restaurants[0].price_range_end_amount == 500.5
    assert restaurants[0].price_range_currency_code == "THB"
