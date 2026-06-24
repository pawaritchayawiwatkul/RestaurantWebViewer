"""Command-line interface for bangkok-restaurant-collector."""

from __future__ import annotations

import argparse
import logging
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

from .boundary import Boundary
from .checkpoint import FingerprintMismatchError
from .config import AppConfig, DEFAULT_BBOX, config_as_log_dict, parse_bbox
from .grid import generate_grid
from .pipeline import CollectorPipeline, RunSummary


def build_parser() -> argparse.ArgumentParser:
    """Build the command-line parser."""
    parser = argparse.ArgumentParser(prog="bangkok-restaurant-collector")
    parser.add_argument("--bbox", help="MIN_LAT,MIN_LNG,MAX_LAT,MAX_LNG")
    parser.add_argument("--boundary-geojson", type=Path)
    parser.add_argument("--output", type=Path, default=Path("output/bangkok_restaurants.csv"))
    parser.add_argument("--cell-size-km", type=float, default=1.5)
    parser.add_argument("--minimum-rating", type=float, default=4.0)
    parser.add_argument("--minimum-rating-count", type=int, default=200)
    parser.add_argument("--max-subdivision-depth", type=int, default=3)
    parser.add_argument("--minimum-cell-size-km", type=float, default=0.1875)
    parser.add_argument("--disable-adaptive-subdivision", action="store_true")
    parser.add_argument("--fetch-missing-details", action="store_true")
    parser.add_argument("--save-raw-responses", action="store_true")
    parser.add_argument("--retry-failed-cells", action="store_true")
    parser.add_argument("--reset-progress", action="store_true")
    parser.add_argument("--request-delay-seconds", type=float, default=0.2)
    parser.add_argument("--timeout-seconds", type=float, default=30.0)
    parser.add_argument("--maximum-attempts", type=int, default=5)
    parser.add_argument("--max-api-requests", type=int)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--yes", action="store_true", help="Confirm API requests without prompting")
    parser.add_argument("--verbose", action="store_true")
    return parser


def main(argv: list[str] | None = None) -> int:
    """CLI entry point."""
    args = build_parser().parse_args(argv)
    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
    )
    load_dotenv()

    try:
        bbox = parse_bbox(args.bbox) if args.bbox else DEFAULT_BBOX
        config = AppConfig(
            bbox=bbox,
            boundary_geojson=args.boundary_geojson,
            output=args.output,
            cell_size_km=args.cell_size_km,
            minimum_rating=args.minimum_rating,
            minimum_rating_count=args.minimum_rating_count,
            max_subdivision_depth=args.max_subdivision_depth,
            minimum_cell_size_km=args.minimum_cell_size_km,
            adaptive_subdivision=not args.disable_adaptive_subdivision,
            request_delay_seconds=args.request_delay_seconds,
            timeout_seconds=args.timeout_seconds,
            maximum_attempts=args.maximum_attempts,
            save_raw_responses=args.save_raw_responses,
            fetch_missing_details=args.fetch_missing_details,
            retry_failed_cells=args.retry_failed_cells,
            max_api_requests=args.max_api_requests,
        )
        boundary = Boundary.from_geojson(args.boundary_geojson, bbox) if args.boundary_geojson else Boundary(bbox)
        initial_cells = [cell for cell in generate_grid(config.bbox, config.cell_size_km) if boundary.cell_intersects(cell)]
        _print_startup(config, len(initial_cells))
        if args.dry_run:
            return 0
        if not args.yes and not _confirm():
            print("Aborted before making API requests.")
            return 1
        api_key = os.getenv("GOOGLE_MAPS_API_KEY")
        if not api_key:
            print("GOOGLE_MAPS_API_KEY is missing. Add it to .env or the runtime environment.", file=sys.stderr)
            return 2
        pipeline = CollectorPipeline(config, api_key=api_key, boundary=boundary, reset_progress=args.reset_progress)
        summary = pipeline.run()
        _print_summary(summary)
        return 0
    except FingerprintMismatchError as exc:
        print(str(exc), file=sys.stderr)
        return 3
    except Exception as exc:
        logging.exception("Collector failed")
        print(f"Error: {exc}", file=sys.stderr)
        return 1


def _print_startup(config: AppConfig, cell_count: int) -> None:
    print("Bangkok Restaurant Collector")
    print(f"Approximate initial grid cells: {cell_count}")
    print("Adaptive subdivision can increase the final number of API requests.")
    print(f"Active filters: rating >= {config.minimum_rating}, userRatingCount >= {config.minimum_rating_count}")
    print(f"Output CSV: {config.output}")
    print("Configuration:")
    for key, value in config_as_log_dict(config).items():
        print(f"  {key}: {value}")


def _confirm() -> bool:
    answer = input("Proceed with Google Places API requests? Type 'yes' to continue: ").strip().lower()
    return answer == "yes"


def _print_summary(summary: RunSummary) -> None:
    print("\nRun summary")
    print(f"Initial grid cell count: {summary.initial_grid_cell_count}")
    print(f"Total cells processed: {summary.total_cells_processed}")
    print(f"Child cells created: {summary.child_cells_created}")
    print(f"Successful cells: {summary.successful_cells}")
    print(f"Failed cells: {summary.failed_cells}")
    print(f"Saturated cells: {summary.saturated_cells}")
    print(f"API requests made: {summary.api_requests_made}")
    print(f"Places returned: {summary.places_returned}")
    print(f"Places accepted: {summary.places_accepted}")
    print(f"Unique restaurants in CSV: {summary.unique_restaurants}")
    print(f"Duplicate results encountered: {summary.duplicate_results_encountered}")
    print(f"Output CSV path: {summary.output_csv_path}")
    print(f"Checkpoint path: {summary.checkpoint_path}")
    print(f"Runtime: {summary.runtime_seconds:.1f}s")
