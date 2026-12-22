# FreeFlix Finder

A movie-first discovery app for finding titles with verified free viewing options in the United States, Canada, and United Kingdom.

## Features
- Search and browse movie titles from Watchmode.
- Verify each displayed movie against regional sources and show only Watchmode `free` offers with an official web URL.
- Country selector for US, CA, and GB.
- Movie detail panels with available synopsis/rating metadata and official provider links.
- Local-device watchlist; no user account required.
- Responsive dark cinematic UI with original CSS-generated poster art.
- Provider directory is informational only; only title-specific verified sources appear as watch links.

## Run / deploy
Static HTML plus one Vercel serverless function. Deploy the repository root as a Vercel project with no build command. The function at `api/watchmode/[...path].js` proxies approved Watchmode endpoints.

## Catalog key
Open Settings in the app and enter a Watchmode API key. The key is stored in local browser storage and sent in an HTTPS request header to the site's API route. It is not committed to this repository or saved as a Vercel environment variable. Use Watchmode's free developer plan only, select US, CA, and GB, and comply with Watchmode's attribution and non-commercial terms. API quotas apply.

## Free-only rules
Only sources returned with `type === "free"` and a `web_url` are displayed as watch options. Rental, purchase, and subscription offers are excluded. Provider directory entries do not imply that a particular movie is available there.

## Rights and limitations
FreeFlix Finder does not host, download, proxy, or embed movies. It links to official provider pages. Poster artwork is generated with CSS and typography; no provider or studio poster images are copied. Catalog metadata is provided subject to Watchmode's terms and attribution. This project does not scrape provider websites. No paid dependencies, hosting, API plan, or custom domain is required by the app itself.

## Production workflow
All authorized source changes go directly to `main`. Do not create preview branches or preview deployments unless the owner explicitly requests them.
