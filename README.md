# Scam-Shield
ScamShield is a web-based risk-analysis platform that helps users identify potentially fraudulent messages, URLs, phone numbers, emails, job offers, marketplace listings, and other suspicious content.

## Authenticated scan API

Scan endpoints require the existing bearer-token authentication:

- `POST /api/scans` analyzes content and saves the result for the authenticated user. The request accepts `type`, `text`, and an optional PDF `fileName` (for job-offer scans).
- `GET /api/scans` returns that user's paginated history. It accepts `page`, `limit` (maximum 100), `q`, `type`, and `risk` (`low`, `medium`, or `high`) query parameters.
- `GET /api/scans/summary` returns account scan statistics.
- `GET /api/scans/:id` returns one of the authenticated user's saved records.
- `DELETE /api/scans/:id` deletes one of the authenticated user's saved records.

Submitted messages and extracted PDF text are analyzed but not persisted. Scan history stores the result metadata, detected signals, recommendations, timestamp, and optional PDF filename. MongoDB must be configured and reachable for authenticated scans and account history; guest scans continue to use local browser history.

## Downloadable scan reports

Completed scans can be downloaded as ScamShield-branded PDF reports from the scanner results and saved scan details. Reports include the scan date, type, risk assessment, detected signals, explanation, recommendations, and PDF filename when available. Submitted messages and extracted PDF contents are not included.

## Production deployment

### Backend on Render

- Create a **Web Service** from this repository and set its root directory to `backend`.
- Build command: `npm ci --include=dev && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`
- Configure `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` in the Render dashboard. Render supplies `PORT`.
- Set `CLIENT_URL` to the exact HTTPS origin used by the production frontend. Generate a strong, unique `JWT_SECRET`; do not commit it.
- The backend currently issues JWTs with a fixed seven-day expiry; `JWT_EXPIRES_IN` is not a supported setting.

The health endpoint reports the database state in its JSON response. Confirm `database.status` is `connected`; an HTTP 200 alone confirms only that the API process is responding.

### Frontend on Vercel

- Import the repository and set the project root directory to `frontend`.
- Use the Vite framework preset, build command `npm run build`, and output directory `dist`.
- Set `VITE_API_URL` to the Render API base URL, including `/api` (for example, `https://<your-render-service>.onrender.com/api`).
- Do not set `VITE_DEMO_AUTH=true` in production. It is a development-only frontend option and is not real backend authentication.

`frontend/vercel.json` rewrites direct route requests to the React app entry point so refreshes on routes such as `/login` and `/dashboard` work.

### MongoDB Atlas

Use the MongoDB connection string as the Render-only `MONGODB_URI` setting. Create a database user with only the permissions the app needs, and allow connections from the Render service's outbound IP ranges in the Atlas Network Access list. Never put MongoDB credentials or `JWT_SECRET` in Vercel variables or any `VITE_` variable.
