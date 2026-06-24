"""Pandas DataFrame storage with atomic CSV writes."""

from __future__ import annotations

import os
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Any

import pandas as pd

from .models import Restaurant

CSV_COLUMNS = [
    "place_id",
    "name",
    "formatted_address",
    "latitude",
    "longitude",
    "rating",
    "user_ratings_total",
    "primary_type",
    "types",
    "business_status",
    "national_phone_number",
    "international_phone_number",
    "website_uri",
    "google_maps_uri",
    "price_level",
    "price_range",
    "price_range_start_amount",
    "price_range_end_amount",
    "price_range_currency_code",
    "source_cell_ids",
    "first_seen_at_utc",
    "last_seen_at_utc",
]


class RestaurantStore:
    """Maintains the restaurant DataFrame and atomically writes it to CSV."""

    def __init__(self, output_path: Path) -> None:
        self.output_path = output_path
        self.df = self._load(output_path)

    @property
    def place_ids(self) -> set[str]:
        """Return known Place IDs."""
        if self.df.empty:
            return set()
        return set(self.df["place_id"].dropna().astype(str))

    def merge(self, restaurants: list[Restaurant]) -> int:
        """Merge accepted restaurants and return duplicate count."""
        duplicate_count = 0
        for restaurant in restaurants:
            row = restaurant.to_row()
            matches = self.df.index[self.df["place_id"] == restaurant.place_id].tolist()
            if not matches:
                self.df = pd.concat([self.df, pd.DataFrame([row], columns=CSV_COLUMNS)], ignore_index=True)
                continue
            duplicate_count += 1
            idx = matches[0]
            self._merge_row(idx, row)
        self._coerce_and_sort()
        return duplicate_count

    def save_atomic(self) -> None:
        """Write the full DataFrame to a temporary file and atomically replace output."""
        self.output_path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp_name = tempfile.mkstemp(prefix=f".{self.output_path.name}.", suffix=".tmp", dir=self.output_path.parent)
        try:
            with os.fdopen(fd, "w", encoding="utf-8-sig", newline="") as handle:
                self.df.to_csv(handle, index=False)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(tmp_name, self.output_path)
        finally:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)

    def _load(self, output_path: Path) -> pd.DataFrame:
        if output_path.exists():
            df = pd.read_csv(output_path, encoding="utf-8-sig")
            for column in CSV_COLUMNS:
                if column not in df.columns:
                    df[column] = None
            df = df[CSV_COLUMNS]
        else:
            df = pd.DataFrame(columns=CSV_COLUMNS)
        return _coerce_dataframe(df)

    def _merge_row(self, idx: int, row: dict[str, Any]) -> None:
        for column, value in row.items():
            if column == "first_seen_at_utc":
                self.df.at[idx, column] = _earliest_timestamp(self.df.at[idx, column], value)
            elif column == "last_seen_at_utc":
                self.df.at[idx, column] = _latest_timestamp(self.df.at[idx, column], value)
            elif column == "source_cell_ids":
                self.df.at[idx, column] = _merge_semicolon_values(self.df.at[idx, column], value)
            elif column == "types":
                self.df.at[idx, column] = _merge_semicolon_values(self.df.at[idx, column], value)
            elif _is_empty(self.df.at[idx, column]) and not _is_empty(value):
                self.df.at[idx, column] = value

    def _coerce_and_sort(self) -> None:
        self.df = _coerce_dataframe(self.df)
        if not self.df.empty:
            self.df = self.df.sort_values(
                by=["user_ratings_total", "rating", "name"],
                ascending=[False, False, True],
                na_position="last",
            ).reset_index(drop=True)


def _coerce_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    for column in CSV_COLUMNS:
        if column not in df.columns:
            df[column] = None
    df = df[CSV_COLUMNS]
    df["latitude"] = pd.to_numeric(df["latitude"], errors="coerce")
    df["longitude"] = pd.to_numeric(df["longitude"], errors="coerce")
    df["rating"] = pd.to_numeric(df["rating"], errors="coerce")
    df["user_ratings_total"] = pd.to_numeric(df["user_ratings_total"], errors="coerce").astype("Int64")
    df["price_range_start_amount"] = pd.to_numeric(df["price_range_start_amount"], errors="coerce")
    df["price_range_end_amount"] = pd.to_numeric(df["price_range_end_amount"], errors="coerce")
    return df


def _is_empty(value: Any) -> bool:
    if value is None:
        return True
    try:
        if pd.isna(value):
            return True
    except (TypeError, ValueError):
        pass
    return value == ""


def _merge_semicolon_values(old: Any, new: Any) -> str:
    values: set[str] = set()
    for item in (old, new):
        if _is_empty(item):
            continue
        values.update(part for part in str(item).split(";") if part)
    return ";".join(sorted(values))


def _parse_timestamp(value: Any) -> datetime | None:
    if _is_empty(value):
        return None
    return datetime.fromisoformat(str(value))


def _earliest_timestamp(old: Any, new: Any) -> str | None:
    values = [value for value in (_parse_timestamp(old), _parse_timestamp(new)) if value]
    return min(values).isoformat() if values else None


def _latest_timestamp(old: Any, new: Any) -> str | None:
    values = [value for value in (_parse_timestamp(old), _parse_timestamp(new)) if value]
    return max(values).isoformat() if values else None
