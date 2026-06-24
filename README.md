# bangkok-restaurant-collector

A production-ready Python command-line collector for highly reviewed Bangkok restaurants using the official Google Places API (New) Nearby Search endpoint.

The collector divides Bangkok into an approximately 1.5 km grid, searches each cell, filters for restaurants with at least 200 ratings and a rating of at least 4.0, deduplicates by Google Place ID, and saves progress atomically after every processed cell.

## Important Google Maps Platform Notice

Google Maps Platform content is subject to Google's current storage, caching, attribution, display, and usage requirements. This project uses the official Places API (New) and does not scrape Google Maps HTML, use browser automation, bypass API limits, or call undocumented endpoints.

Place IDs have special storage treatment and can generally be retained. Other Places API fields may be subject to storage and caching restrictions. Treat the generated CSV as a processing/checkpoint artifact unless your intended retention and commercial use have been reviewed against the current Google Maps Platform terms. You are responsible for compliant retention, display, attribution, refresh behavior, and deletion behavior.

## Setup

Create a virtual environment:

```bash
python3.11 -m venv .venv
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -e ".[dev]"
```

Create your environment file:

```bash
cp .env.example .env
```

Then place your API key in `.env`:

```bash
GOOGLE_MAPS_API_KEY=replace_with_your_api_key
```

The application reads the key only at runtime and never writes it to logs, checkpoints, or raw response files.

## Boundary

The default Bangkok bounding box is approximate:

```text
min_lat: 13.45
min_lng: 100.30
max_lat: 13.96
max_lng: 100.95
```

For better geographic accuracy, pass an official Bangkok boundary GeoJSON:

```bash
python -m bangkok_restaurant_collector \
  --boundary-geojson boundaries/bangkok.geojson \
  --output output/bangkok_restaurants.csv \
  --yes
```

Polygon and MultiPolygon GeoJSON geometries are supported. Returned restaurants outside the active boundary are rejected because circular searches can extend beyond cell edges.

## Usage

Dry run, with no API requests and no output files:

```bash
python -m bangkok_restaurant_collector \
  --dry-run
```

Run with default production filters:

```bash
python -m bangkok_restaurant_collector \
  --minimum-rating 4.0 \
  --minimum-rating-count 200 \
  --cell-size-km 1.5 \
  --yes
```

Use a custom boundary:

```bash
python -m bangkok_restaurant_collector \
  --boundary-geojson boundaries/bangkok.geojson \
  --output output/bangkok_restaurants.csv \
  --yes
```

Retry failed cells:

```bash
python -m bangkok_restaurant_collector \
  --retry-failed-cells \
  --yes
```

Start a new compatible run and stop after 100 API requests:

```bash
python -m bangkok_restaurant_collector \
  --reset-progress \
  --max-api-requests 100 \
  --yes
```

Use the installed console command:

```bash
bangkok-restaurant-collector --dry-run
```

## Output

Default output files are written under `output/`:

- `bangkok_restaurants.csv`: UTF-8 BOM CSV for Excel compatibility with Thai text.
- `progress.json`: resumable checkpoint with configuration fingerprint and cell state.
- `saturated_cells.csv`: cells that still returned the maximum result count at the subdivision limit.
- `raw_responses.jsonl`: optional audit log when `--save-raw-responses` is enabled.

The CSV is sorted by `user_ratings_total` descending, then `rating` descending, then `name` ascending. It includes Google price level plus price range fields when returned by Places API. Duplicate restaurants are merged by `place_id`; missing fields are filled from later sightings, timestamps are preserved, and source cell IDs are merged deterministically.

## API Behavior

The collector calls:

```text
POST https://places.googleapis.com/v1/places:searchNearby
```

It sends an explicit `X-Goog-FieldMask` and never sends `X-Goog-FieldMask: *`.

Nearby Search returns at most 20 places. When a cell returns exactly 20 results, the collector treats it as potentially saturated, keeps the parent results, subdivides the cell into four children, and processes the children. This continues until the configured maximum subdivision depth or minimum cell size is reached.

Reliability behavior includes request timeouts, exponential backoff with jitter, `Retry-After` handling, retries for HTTP 429 and 500/502/503/504, retries for connection and timeout failures, and no automatic retries for ordinary 400-series API errors.

## Key Options

```text
--bbox MIN_LAT,MIN_LNG,MAX_LAT,MAX_LNG
--boundary-geojson path/to/bangkok_boundary.geojson
--cell-size-km 1.5
--minimum-rating 4.0
--minimum-rating-count 200
--max-subdivision-depth 3
--minimum-cell-size-km 0.1875
--disable-adaptive-subdivision
--fetch-missing-details
--save-raw-responses
--retry-failed-cells
--reset-progress
--request-delay-seconds 0.2
--timeout-seconds 30
--maximum-attempts 5
--max-api-requests 100
--dry-run
--yes
--verbose
```

## Tests

Tests use mocked API responses and never call the real Google API:

```bash
pytest
```
