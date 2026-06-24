# Contributing

## Branch Workflow

- `dev` is the development and staging branch.
- `main` is the protected production branch.
- Start all development from `dev`.
- Create feature or fix branches from `dev`, for example:
  - `feature/excel-upload`
  - `feature/map-clustering`
  - `feature/restaurant-filters`
  - `fix/coordinate-validation`
- Open Pull Requests from feature/fix branches into `dev`.
- `dev` deploys to Vercel Preview/Staging.
- Only approved Pull Requests from `dev` may merge into `main`.
- `main` deploys to Vercel Production.
- Never deploy unfinished work directly to `main`.

## Local Checks

Run these before opening a Pull Request:

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
```

## Pull Request Expectations

- Keep changes focused and reviewable.
- Include tests for importer, filter, validation, or map behavior changes.
- Do not commit secrets, `.env` files, uploaded restaurant files, logs, or build output.
- Document new environment variables in `.env.example` and `README.md`.
