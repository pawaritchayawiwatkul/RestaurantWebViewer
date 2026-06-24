"""Place parsing and acceptance filtering."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from .boundary import Boundary
from .models import FilterStats, Restaurant


def parse_and_filter_places(
    places: list[dict[str, Any]],
    *,
    boundary: Boundary,
    cell_id: str,
    minimum_rating: float,
    minimum_rating_count: int,
    seen_place_ids: set[str] | None = None,
    now_utc: datetime,
) -> tuple[list[Restaurant], FilterStats]:
    """Normalize and filter raw Google Places results."""
    stats = FilterStats(returned=len(places))
    accepted: list[Restaurant] = []
    seen_place_ids = seen_place_ids or set()
    batch_place_ids: set[str] = set()

    for place in places:
        place_id = _as_str(place.get("id"))
        rating = _as_float(place.get("rating"))
        rating_count = _as_int(place.get("userRatingCount"))
        location = place.get("location") or {}
        lat = _as_float(location.get("latitude"))
        lng = _as_float(location.get("longitude"))

        if not place_id or rating is None or rating_count is None or lat is None or lng is None:
            stats.missing_required_fields += 1
            continue
        if place.get("businessStatus") == "CLOSED_PERMANENTLY":
            stats.permanently_closed += 1
            continue
        if not boundary.contains(lat, lng):
            stats.outside_boundary += 1
            continue
        if rating < minimum_rating:
            stats.below_rating_threshold += 1
            continue
        if rating_count < minimum_rating_count:
            stats.below_rating_count_threshold += 1
            continue

        if place_id in seen_place_ids or place_id in batch_place_ids:
            stats.duplicated += 1
        batch_place_ids.add(place_id)
        price_range = _parse_price_range(place.get("priceRange"))

        accepted.append(
            Restaurant(
                place_id=place_id,
                name=_extract_display_name(place.get("displayName")),
                formatted_address=_as_str(place.get("formattedAddress")),
                latitude=lat,
                longitude=lng,
                rating=rating,
                user_ratings_total=rating_count,
                primary_type=_as_str(place.get("primaryType")),
                types=sorted(str(item) for item in place.get("types", []) if item),
                business_status=_as_str(place.get("businessStatus")),
                national_phone_number=_as_str(place.get("nationalPhoneNumber")),
                international_phone_number=_as_str(place.get("internationalPhoneNumber")),
                website_uri=_as_str(place.get("websiteUri")),
                google_maps_uri=_as_str(place.get("googleMapsUri")),
                price_level=_as_str(place.get("priceLevel")),
                price_range=price_range["summary"],
                price_range_start_amount=price_range["start_amount"],
                price_range_end_amount=price_range["end_amount"],
                price_range_currency_code=price_range["currency_code"],
                source_cell_ids={cell_id},
                first_seen_at_utc=now_utc,
                last_seen_at_utc=now_utc,
            )
        )
        stats.accepted += 1
    return accepted, stats


def _extract_display_name(value: Any) -> str | None:
    if isinstance(value, dict):
        return _as_str(value.get("text"))
    return _as_str(value)


def _as_str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _as_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _as_int(value: Any) -> int | None:
    if value is None:
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _parse_price_range(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict):
        return {"summary": None, "start_amount": None, "end_amount": None, "currency_code": None}

    start = _parse_money(value.get("startPrice"))
    end = _parse_money(value.get("endPrice"))
    currency_code = start["currency_code"] or end["currency_code"]
    start_amount = start["amount"]
    end_amount = end["amount"]

    summary = None
    if start_amount is not None and end_amount is not None:
        summary = f"{currency_code} {_format_amount(start_amount)}-{_format_amount(end_amount)}" if currency_code else f"{_format_amount(start_amount)}-{_format_amount(end_amount)}"
    elif start_amount is not None:
        summary = f"{currency_code} {_format_amount(start_amount)}+" if currency_code else f"{_format_amount(start_amount)}+"
    elif end_amount is not None:
        summary = f"up to {currency_code} {_format_amount(end_amount)}" if currency_code else f"up to {_format_amount(end_amount)}"

    return {
        "summary": summary,
        "start_amount": start_amount,
        "end_amount": end_amount,
        "currency_code": currency_code,
    }


def _parse_money(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict):
        return {"amount": None, "currency_code": None}
    units = _as_float(value.get("units"))
    nanos = _as_float(value.get("nanos")) or 0.0
    amount = units
    if amount is not None:
        amount += nanos / 1_000_000_000
    return {"amount": amount, "currency_code": _as_str(value.get("currencyCode"))}


def _format_amount(value: float) -> str:
    return str(int(value)) if value.is_integer() else f"{value:.2f}".rstrip("0").rstrip(".")
