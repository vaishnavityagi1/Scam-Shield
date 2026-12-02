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

## Production deployment on Render

The repository-root `render.yaml` defines both services, their build commands, the API health check, the React Router rewrite, and the API/frontend URL links. To deploy:

1. Push this project to `vaishnavityagi1/Scam-Shield` and make sure the changes are on the branch you want to deploy.
2. In Render, choose **New > Blueprint**, connect that exact GitHub repository, and select the deployment branch. Keep the Blueprint path at `render.yaml` in the repository root, then apply the Blueprint.
3. When Render prompts for `MONGODB_URI`, enter the MongoDB Atlas connection string in Render's private environment settings. Do not add it to GitHub or any `VITE_` variable. Make sure Atlas Network Access permits connections from the Render backend.
4. Wait for the backend and static site to finish deploying. The Blueprint generates `JWT_SECRET` and wires the frontend host into backend CORS and the backend host into the frontend API URL.
5. Open the backend service's `/api/health` URL. Confirm both `api.status` and `database.status` report `running` and `connected`, then load the frontend and try registration/login and a saved scan.

The backend service uses root directory `backend`, build command `npm ci --include=dev && npm run build`, start command `npm start`, and health check `/api/health`. The static site uses root directory `frontend`, build command `npm ci && npm run build`, and publish directory `dist`. The Blueprint pins Node.js 22.12.0 for both builds.

Render supplies `PORT`. `CLIENT_URL` and `VITE_API_URL` are connected to the other service by the Blueprint; the code accepts Render's scheme-less host reference and adds HTTPS and `/api` as needed. Do not set `VITE_DEMO_AUTH=true` in production; it is a development-only option and is not real backend authentication.

If configuring the existing Render services manually, set `CLIENT_URL` on the backend to the frontend's exact public origin (no path), and set `VITE_API_URL` on the static site to the backend's public HTTPS URL ending in `/api`. With the service names in this Blueprint, those values are `https://vaishnavityagi1-scamshield-frontend.onrender.com` and `https://vaishnavityagi1-scamshield-api.onrender.com/api`; use the actual public hostnames Render shows if they differ. Save the static-site environment change and redeploy it because Vite embeds `VITE_` values during the build. A production `VITE_API_URL` must not point to localhost or use HTTP.

The backend currently issues JWTs with a fixed seven-day expiry; `JWT_EXPIRES_IN` is not a supported setting. The health endpoint can return HTTP 200 while MongoDB is unavailable, so check `database.status` before treating deployment as ready. Never commit MongoDB credentials or `JWT_SECRET`, and never put either in a `VITE_` variable.
