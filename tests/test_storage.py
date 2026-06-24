from datetime import datetime, timezone

import pandas as pd

from bangkok_restaurant_collector.models import Restaurant
from bangkok_restaurant_collector.storage import RestaurantStore


def test_deduplication_and_duplicate_field_merging(tmp_path) -> None:
    output = tmp_path / "restaurants.csv"
    store = RestaurantStore(output)
    first = Restaurant("p1", "A", None, 1, 2, 4.5, 2000, source_cell_ids={"c1"}, first_seen_at_utc=datetime(2024, 1, 1, tzinfo=timezone.utc), last_seen_at_utc=datetime(2024, 1, 1, tzinfo=timezone.utc))
    second = Restaurant("p1", "A", "addr", 1, 2, 4.5, 2000, website_uri="https://example.com", source_cell_ids={"c2"}, first_seen_at_utc=datetime(2024, 1, 2, tzinfo=timezone.utc), last_seen_at_utc=datetime(2024, 1, 2, tzinfo=timezone.utc))
    store.merge([first])
    duplicates = store.merge([second])
    assert duplicates == 1
    row = store.df.iloc[0]
    assert row["formatted_address"] == "addr"
    assert row["website_uri"] == "https://example.com"
    assert row["source_cell_ids"] == "c1;c2"


def test_atomic_csv_saving_and_thai_utf8_bom(tmp_path) -> None:
    output = tmp_path / "restaurants.csv"
    store = RestaurantStore(output)
    store.merge([Restaurant("p1", "ร้านอาหาร", "addr", 1, 2, 4.5, 2000, source_cell_ids={"c1"}, first_seen_at_utc=datetime.now(timezone.utc), last_seen_at_utc=datetime.now(timezone.utc))])
    store.save_atomic()
    assert output.read_bytes().startswith(b"\xef\xbb\xbf")
    df = pd.read_csv(output, encoding="utf-8-sig")
    assert df.loc[0, "name"] == "ร้านอาหาร"
