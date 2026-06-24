# Ola Restaurant Map Viewer

Ola Restaurant Map Viewer is a static React, TypeScript, Vite, Tailwind CSS application for importing restaurant Excel/CSV files and reviewing the records on an interactive Google Map. Uploaded files are parsed in the browser, validated, normalized, deduplicated, searched, filtered, and displayed as clustered Advanced Markers.

The app starts with `0 results`; no restaurant sample data is bundled by default.

## Screenshots

Run the app locally, upload a restaurant file, and capture desktop/mobile screenshots for release notes or deployment documentation.

## Requirements

- Node.js 20 or newer
- npm with `package-lock.json`
- Google Maps browser API key
- Google Maps Map ID for Advanced Markers

## Local Setup

```bash
npm ci
cp .env.example .env
npm run dev
```

Open:

```text
http://127.0.0.1:5173/
```

## Environment Variables

```text
VITE_GOOGLE_MAPS_API_KEY
VITE_GOOGLE_MAPS_MAP_ID
```

Do not commit real values. Browser map keys are visible in frontend requests by design, so API restrictions are required.

## Google Cloud Setup

1. Create a Google Cloud project with billing enabled.
2. Enable **Maps JavaScript API**.
3. Enable **Places API** for selected-place photos.
4. Create a browser API key.
5. Restrict the key by HTTP referrer.
6. Restrict the key to **Maps JavaScript API** and **Places API**.
7. Create a Google Map ID for Advanced Markers.
8. Add the key and Map ID to `.env` locally and to Vercel environment variables for deployment.

Local referrers:

```text
http://127.0.0.1:5173/*
http://localhost:5173/*
```

Production referrers:

```text
https://your-domain.com/*
https://*.your-domain.com/*
```

Vercel preview referrers:

```text
https://*.vercel.app/*
```

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
```

## Supported File Formats

Upload by file picker or drag and drop:

- `.csv`
- `.xlsx`
- `.xls`

Maximum upload size: `50 MB`.

Uploads are parsed entirely in the browser. Files are not sent to a backend and are not permanently stored.

## Expected Columns

The canonical CSV schema is:

```text
place_id,name,formatted_address,latitude,longitude,rating,user_ratings_total,primary_type,types,business_status,national_phone_number,international_phone_number,website_uri,google_maps_uri,price_level,price_range,price_range_start_amount,price_range_end_amount,price_range_currency_code,source_cell_ids,first_seen_at_utc,last_seen_at_utc,source_platform,notes,uploaded_date
```

The importer also accepts common aliases, including:

```text
name, restaurant_name, ชื่อร้าน
address, formatted_address, ที่อยู่
lat, latitude, ละติจูด
lng, lon, longitude, ลองจิจูด
review_count, reviews, user_ratings_total
category, primary_type
phone, phone_number, national_phone_number
google_maps_url, google_maps_uri
source, platform, source_platform
uploaded_date, import_date
notes
```

Latitude and longitude are required for map display. Invalid or missing-coordinate rows are skipped and counted in the import summary rather than crashing the upload.

## Import Validation

After upload, the summary panel shows:

- Total rows
- Valid restaurants
- Visible restaurants
- Invalid rows
- Invalid-coordinate rows
- Missing-coordinate rows
- Duplicate rows removed
- Missing Place IDs
- Business-status counts

Duplicate `place_id` rows are merged. If `place_id` is missing, a stable generated ID is created from name, coordinates, and address.

## Map, Search, and Filters

The app supports:

- Marker clustering with `@googlemaps/markerclusterer`
- `google.maps.marker.AdvancedMarkerElement`
- One shared Google Maps `InfoWindow`
- Selected-place photo lookup through Places API
- Search by restaurant name, address, type, place ID, phone, source, and notes
- Filters for rating, review count, business status, primary type, price level, source platform, import date, price range, and current map viewport
- Stable sorting by rating, reviews, name, recent date, price, and distance from map center
- Virtualized restaurant list for large imports

## Branch Strategy

- `dev` is development/staging.
- `main` is protected production.
- Create feature/fix branches from `dev`.
- Merge feature/fix branches into `dev` by Pull Request.
- Merge `dev` into `main` only by approved Pull Request.
- Never deploy unfinished work directly to `main`.

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## GitHub Actions

CI runs on pushes to `dev` and `main`, and on Pull Requests targeting `dev` or `main`.

The workflow runs:

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
```

## Vercel Deployment

Use Vercel for the static frontend.

- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm ci`

Deployment workflow:

- `main` deploys to Vercel Production.
- `dev` deploys to Preview/Staging.
- Feature branches and Pull Requests deploy to Vercel Preview.

See [VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md).

## Data Privacy

Uploaded files remain on the user’s device. The app has no backend upload endpoint and does not store restaurant records, phone numbers, uploaded files, or API keys. Optional local persistence stores only filter settings, sort option, and sidebar state.

## Security Notes

- Real secrets belong in `.env` locally and Vercel environment variables remotely.
- `.env*`, uploads, logs, build output, local databases, and IDE files are ignored.
- Uploaded file extension, MIME type, and size are validated before parsing.
- CSV and Excel cell values are rendered through React, not raw HTML injection.
- External URLs are validated before rendering links.
- Vercel security headers are configured in `vercel.json`.

## Troubleshooting

- Invalid Excel columns: confirm your file has latitude/longitude columns or supported aliases.
- Missing coordinates: rows without valid latitude and longitude are skipped and counted.
- Invalid coordinates: latitude must be `-90` to `90`; longitude must be `-180` to `180`.
- Empty first load: expected behavior; upload a CSV/XLS/XLSX file.
- Empty results after upload: clear filters and review the validation summary.
- Map does not load: verify `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_MAP_ID`, API enablement, billing, and referrer restrictions.
- Photos do not appear: enable Places API and allow it in API key restrictions.
- Build errors: run `npm ci`, then `npm run typecheck`, `npm run lint`, and `npm run test`.

## Rollback

For Vercel, open **Deployments**, select the previous healthy deployment, and choose **Promote to Production**. You can also revert the commit in GitHub and merge the revert into `main`.

## Known Limitations

- Distance sorting uses straight-line Haversine distance, not driving distance.
- The app does not call Places API to refresh all CSV fields.
- Very large marker sets still depend on browser and Google Maps rendering performance.
