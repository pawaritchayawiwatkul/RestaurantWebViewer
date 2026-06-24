# Vercel Deployment

## 1. Connect GitHub to Vercel

1. Push this repository to GitHub.
2. In Vercel, choose **Add New Project**.
3. Import the GitHub repository.
4. Confirm Vercel detects **Vite**.
5. Use:
   - Build command: `npm run build`
   - Output directory: `dist`
   - Install command: `npm ci`

## 2. Production Branch

Set **Production Branch** to:

```text
main
```

Deployments from `main` are production deployments.

## 3. Staging and Preview

Use `dev` as the staging branch. Vercel creates Preview deployments for `dev` and Pull Requests by default.

Recommended workflow:

```text
feature/* or fix/* -> Pull Request -> dev -> Preview/Staging
dev -> Pull Request -> main -> Production
```

## 4. Environment Variables

Add these variables separately for Development, Preview, and Production in Vercel:

```text
VITE_GOOGLE_MAPS_API_KEY
VITE_GOOGLE_MAPS_MAP_ID
```

Do not commit API keys or Vercel tokens.

## 5. Map API Key Restrictions

Use a browser API key restricted by HTTP referrer.

Local development:

```text
http://127.0.0.1:5173/*
http://localhost:5173/*
```

Vercel previews:

```text
https://*.vercel.app/*
```

Production:

```text
https://your-domain.com/*
https://*.your-domain.com/*
```

Restrict the key to these APIs:

```text
Maps JavaScript API
Places API
```

## 6. Custom Domain

1. Add the domain in Vercel project settings.
2. Configure DNS as instructed by Vercel.
3. Add the final production domain to the Google Maps API key referrer restrictions.

## 7. Rollback

In Vercel:

1. Open the project.
2. Go to **Deployments**.
3. Select a previous healthy deployment.
4. Choose **Promote to Production**.

Alternatively, revert the commit in GitHub and merge the revert into `main`.
