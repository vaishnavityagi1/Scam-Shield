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
