#!/usr/bin/env python3
"""Filter a restaurant CSV by collected Google Places price range amounts."""

from __future__ import annotations

import argparse
import csv
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Iterable


DEFAULT_INPUT = Path("output/bangkok_restaurants_min200_price_range.csv")
DEFAULT_OUTPUT = Path("output/bangkok_restaurants_min200_price_range_1_200.csv")
START_COLUMN = "price_range_start_amount"
END_COLUMN = "price_range_end_amount"
CURRENCY_COLUMN = "price_range_currency_code"


@dataclass(frozen=True)
class FilterSummary:
    source_rows: int
    kept_rows: int
    missing_price_range_rows: int
    rejected_price_range_rows: int


def parse_decimal(value: str | None) -> Decimal | None:
    value = (value or "").strip()
    if not value:
        return None
    try:
        return Decimal(value)
    except InvalidOperation as exc:
        raise ValueError(f"Invalid numeric amount: {value!r}") from exc


def row_matches_price_range(
    row: dict[str, str],
    minimum: Decimal,
    maximum: Decimal,
    *,
    currency: str | None,
    include_open_ended: bool,
) -> bool:
    start = parse_decimal(row.get(START_COLUMN))
    end = parse_decimal(row.get(END_COLUMN))

    if start is None and end is None:
        return False

    if currency:
        row_currency = (row.get(CURRENCY_COLUMN) or "").strip().upper()
        if row_currency != currency.upper():
            return False

    if start is not None and start < minimum:
        return False
    if start is not None and start > maximum:
        return False
    if end is not None and end < minimum:
        return False
    if end is not None and end > maximum:
        return False

    # "THB 200+" is not strictly within 1-200 unless the caller asks for it.
    if start is not None and end is None and not include_open_ended:
        return False

    return True


def validate_columns(fieldnames: Iterable[str] | None) -> list[str]:
    if fieldnames is None:
        raise ValueError("Input CSV is empty or missing a header row.")

    normalized = [name.lstrip("\ufeff") for name in fieldnames]
    missing = [name for name in (START_COLUMN, END_COLUMN) if name not in normalized]
    if missing:
        raise ValueError(f"Input CSV is missing required column(s): {', '.join(missing)}")

    return list(fieldnames)


def filter_csv(
    input_path: Path,
    output_path: Path,
    *,
    minimum: Decimal,
    maximum: Decimal,
    currency: str | None,
    include_open_ended: bool,
) -> FilterSummary:
    if minimum > maximum:
        raise ValueError("--min-price cannot be greater than --max-price")

    source_rows = 0
    kept_rows = 0
    missing_price_range_rows = 0
    rejected_price_range_rows = 0

    output_path.parent.mkdir(parents=True, exist_ok=True)

    with input_path.open(newline="", encoding="utf-8-sig") as source_file:
        reader = csv.DictReader(source_file)
        fieldnames = validate_columns(reader.fieldnames)

        with output_path.open("w", newline="", encoding="utf-8-sig") as output_file:
            writer = csv.DictWriter(output_file, fieldnames=fieldnames)
            writer.writeheader()

            for row in reader:
                source_rows += 1
                has_price_amount = bool(
                    (row.get(START_COLUMN) or "").strip()
                    or (row.get(END_COLUMN) or "").strip()
                )

                if not has_price_amount:
                    missing_price_range_rows += 1
                    continue

                if row_matches_price_range(
                    row,
                    minimum,
                    maximum,
                    currency=currency,
                    include_open_ended=include_open_ended,
                ):
                    writer.writerow(row)
                    kept_rows += 1
                else:
                    rejected_price_range_rows += 1

    return FilterSummary(
        source_rows=source_rows,
        kept_rows=kept_rows,
        missing_price_range_rows=missing_price_range_rows,
        rejected_price_range_rows=rejected_price_range_rows,
    )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Filter Bangkok restaurant CSV rows by numeric price range.",
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_INPUT,
        help=f"Source CSV path. Default: {DEFAULT_INPUT}",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT,
        help=f"Filtered CSV path. Default: {DEFAULT_OUTPUT}",
    )
    parser.add_argument(
        "--min-price",
        type=Decimal,
        default=Decimal("1"),
        help="Minimum allowed price amount. Default: 1",
    )
    parser.add_argument(
        "--max-price",
        type=Decimal,
        default=Decimal("200"),
        help="Maximum allowed price amount. Default: 200",
    )
    parser.add_argument(
        "--currency",
        default=None,
        help="Optional currency filter, for example THB. Default: any currency.",
    )
    parser.add_argument(
        "--include-open-ended",
        action="store_true",
        help="Include rows like 'THB 200+' when the lower bound is within range.",
    )
    return parser


def main() -> int:
    args = build_parser().parse_args()

    summary = filter_csv(
        args.input,
        args.output,
        minimum=args.min_price,
        maximum=args.max_price,
        currency=args.currency,
        include_open_ended=args.include_open_ended,
    )

    print(f"Input: {args.input}")
    print(f"Output: {args.output}")
    print(f"Source rows: {summary.source_rows}")
    print(f"Kept rows: {summary.kept_rows}")
    print(f"Rows missing price range: {summary.missing_price_range_rows}")
    print(f"Rows rejected by price range: {summary.rejected_price_range_rows}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
