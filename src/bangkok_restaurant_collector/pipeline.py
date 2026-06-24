"""End-to-end collection pipeline."""

from __future__ import annotations

import csv
import logging
import time
from collections import deque
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from .boundary import Boundary
from .checkpoint import Progress, load_or_create_progress, save_progress_atomic
from .config import AppConfig
from .filters import parse_and_filter_places
from .grid import generate_grid
from .models import FilterStats, GridCell
from .places_client import PlacesApiError, PlacesClient, RawResponseWriter
from .storage import RestaurantStore

LOGGER = logging.getLogger(__name__)


@dataclass
class RunSummary:
    """Human-readable summary counters."""

    initial_grid_cell_count: int
    total_cells_processed: int = 0
    child_cells_created: int = 0
    successful_cells: int = 0
    failed_cells: int = 0
    saturated_cells: int = 0
    api_requests_made: int = 0
    places_returned: int = 0
    places_accepted: int = 0
    unique_restaurants: int = 0
    duplicate_results_encountered: int = 0
    output_csv_path: Path | None = None
    checkpoint_path: Path | None = None
    runtime_seconds: float = 0.0


class RequestLimitReached(RuntimeError):
    """Raised internally when --max-api-requests is reached."""


class CollectorPipeline:
    """Coordinates grid processing, API calls, filtering, and persistence."""

    def __init__(
        self,
        config: AppConfig,
        *,
        api_key: str,
        boundary: Boundary,
        reset_progress: bool = False,
        client: PlacesClient | None = None,
    ) -> None:
        self.config = config
        self.boundary = boundary
        self.initial_cells = [cell for cell in generate_grid(config.bbox, config.cell_size_km) if boundary.cell_intersects(cell)]
        self.cell_by_id = {cell.cell_id: cell for cell in self.initial_cells}
        boundary_digest = boundary.digest(config.boundary_geojson)
        self.fingerprint = config.fingerprint(boundary_digest)
        self.progress = load_or_create_progress(
            config.checkpoint_path,
            fingerprint=self.fingerprint,
            initial_cell_ids=[cell.cell_id for cell in self.initial_cells],
            reset=reset_progress,
        )
        self.store = RestaurantStore(config.output)
        self.client = client or PlacesClient(api_key, config)
        self.raw_writer = RawResponseWriter(config.raw_responses_path) if config.save_raw_responses else None

    def run(self) -> RunSummary:
        """Run the collector until the queue is empty, interrupted, or request-limited."""
        start = time.monotonic()
        summary = RunSummary(
            initial_grid_cell_count=len(self.initial_cells),
            output_csv_path=self.config.output,
            checkpoint_path=self.config.checkpoint_path,
        )
        queue = self._build_queue()
        try:
            while queue:
                cell = queue.popleft()
                if cell.cell_id in set(self.progress.completed_cell_ids):
                    continue
                if cell.cell_id in set(self.progress.failed_cell_ids) and not self.config.retry_failed_cells:
                    continue
                if self.config.max_api_requests is not None and self.progress.request_count >= self.config.max_api_requests:
                    raise RequestLimitReached
                try:
                    self._process_cell(cell, queue, summary)
                except PlacesApiError as exc:
                    LOGGER.error("Cell %s failed permanently: %s", cell.cell_id, exc)
                    _append_unique(self.progress.failed_cell_ids, cell.cell_id)
                    summary.failed_cells += 1
                    save_progress_atomic(self.config.checkpoint_path, self.progress)
        except KeyboardInterrupt:
            LOGGER.warning("Interrupted. Saving current progress before exiting.")
            self.store.save_atomic()
            save_progress_atomic(self.config.checkpoint_path, self.progress)
        except RequestLimitReached:
            LOGGER.info("Maximum API request limit reached. Stopping safely.")
            self.store.save_atomic()
            save_progress_atomic(self.config.checkpoint_path, self.progress)
        finally:
            if self.raw_writer:
                self.raw_writer.close()
            self._write_saturated_report()
            summary.runtime_seconds = time.monotonic() - start
            summary.api_requests_made = self.progress.request_count
            summary.places_accepted = self.progress.accepted_place_count
            summary.unique_restaurants = len(self.store.place_ids)
            summary.saturated_cells = len(self.progress.saturated_cell_ids)
        return summary

    def _process_cell(self, cell: GridCell, queue: deque[GridCell], summary: RunSummary) -> None:
        LOGGER.info("Processing cell %s depth=%s", cell.cell_id, cell.depth)
        response = self.client.search_nearby(cell)
        self.progress.request_count += 1
        if self.raw_writer:
            self.raw_writer.write(cell, cell.radius_meters(self.config.overlap_buffer_meters), response)
        if self.config.fetch_missing_details:
            self._enrich_missing_details(response.places)

        now_utc = datetime.now(timezone.utc)
        restaurants, stats = parse_and_filter_places(
            response.places,
            boundary=self.boundary,
            cell_id=cell.cell_id,
            minimum_rating=self.config.minimum_rating,
            minimum_rating_count=self.config.minimum_rating_count,
            seen_place_ids=self.store.place_ids,
            now_utc=now_utc,
        )
        self._log_stats(cell, stats)
        duplicate_merges = self.store.merge(restaurants)
        self.store.save_atomic()

        _append_unique(self.progress.completed_cell_ids, cell.cell_id)
        if cell.cell_id in self.progress.failed_cell_ids:
            self.progress.failed_cell_ids.remove(cell.cell_id)
        self.progress.accepted_place_count += len(restaurants)
        summary.total_cells_processed += 1
        summary.successful_cells += 1
        summary.places_returned += stats.returned
        summary.duplicate_results_encountered += stats.duplicated + duplicate_merges

        if self._should_subdivide(cell, len(response.places)):
            children = [child for child in cell.subdivide() if self.boundary.cell_intersects(child)]
            for child in children:
                if child.cell_id not in self.cell_by_id:
                    self.cell_by_id[child.cell_id] = child
                if not self._cell_already_known(child.cell_id):
                    queue.append(child)
                    _append_unique(self.progress.queued_subdivision_cell_ids, child.cell_id)
                    summary.child_cells_created += 1
        elif len(response.places) == 20 and self.config.adaptive_subdivision:
            _append_unique(self.progress.saturated_cell_ids, cell.cell_id)

        save_progress_atomic(self.config.checkpoint_path, self.progress)
        if self.config.request_delay_seconds > 0:
            time.sleep(self.config.request_delay_seconds)

    def _should_subdivide(self, cell: GridCell, result_count: int) -> bool:
        return (
            self.config.adaptive_subdivision
            and result_count == 20
            and cell.depth < self.config.max_subdivision_depth
            and (cell.width_km / 2.0) >= self.config.minimum_cell_size_km
        )

    def _enrich_missing_details(self, places: list[dict[str, object]]) -> None:
        detail_fields = ["nationalPhoneNumber", "internationalPhoneNumber", "websiteUri"]
        for place in places:
            if self.config.max_api_requests is not None and self.progress.request_count >= self.config.max_api_requests:
                raise RequestLimitReached
            place_id = place.get("id")
            if not isinstance(place_id, str) or not place_id:
                continue
            missing = [field for field in detail_fields if not place.get(field)]
            if not missing:
                continue
            details = self.client.fetch_missing_details(place_id, missing)
            self.progress.request_count += 1
            for field in missing:
                if details.get(field):
                    place[field] = details[field]

    def _cell_already_known(self, cell_id: str) -> bool:
        known = (
            set(self.progress.initial_grid_cell_ids)
            | set(self.progress.queued_subdivision_cell_ids)
            | set(self.progress.completed_cell_ids)
        )
        return cell_id in known

    def _build_queue(self) -> deque[GridCell]:
        queued: deque[GridCell] = deque()
        completed = set(self.progress.completed_cell_ids)
        failed = set(self.progress.failed_cell_ids)
        for cell_id in self.progress.initial_grid_cell_ids + self.progress.queued_subdivision_cell_ids:
            cell = self._resolve_cell(cell_id)
            if not cell or cell_id in completed:
                continue
            if cell_id in failed and not self.config.retry_failed_cells:
                continue
            queued.append(cell)
        return queued

    def _resolve_cell(self, cell_id: str) -> GridCell | None:
        if cell_id in self.cell_by_id:
            return self.cell_by_id[cell_id]
        root, *suffixes = cell_id.split(".")
        cell = self.cell_by_id.get(root)
        for suffix in suffixes:
            if cell is None:
                return None
            children = {child.cell_id.rsplit(".", 1)[-1]: child for child in cell.subdivide()}
            cell = children.get(suffix)
        if cell:
            self.cell_by_id[cell_id] = cell
        return cell

    def _write_saturated_report(self) -> None:
        if not self.progress.saturated_cell_ids:
            return
        self.config.saturated_cells_path.parent.mkdir(parents=True, exist_ok=True)
        with self.config.saturated_cells_path.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(
                handle,
                fieldnames=[
                    "cell_id",
                    "min_lat",
                    "max_lat",
                    "min_lng",
                    "max_lng",
                    "center_lat",
                    "center_lng",
                    "width_km",
                    "depth",
                ],
            )
            writer.writeheader()
            for cell_id in sorted(self.progress.saturated_cell_ids):
                cell = self._resolve_cell(cell_id)
                if not cell:
                    continue
                writer.writerow(cell.__dict__)

    def _log_stats(self, cell: GridCell, stats: FilterStats) -> None:
        LOGGER.info(
            "Cell %s: returned=%s missing=%s outside=%s below_rating=%s below_count=%s closed=%s duplicated=%s accepted=%s",
            cell.cell_id,
            stats.returned,
            stats.missing_required_fields,
            stats.outside_boundary,
            stats.below_rating_threshold,
            stats.below_rating_count_threshold,
            stats.permanently_closed,
            stats.duplicated,
            stats.accepted,
        )


def _append_unique(values: list[str], value: str) -> None:
    if value not in values:
        values.append(value)
