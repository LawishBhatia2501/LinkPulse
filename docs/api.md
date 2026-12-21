# HTTP API

Open [/docs/](http://localhost:5173/docs/) with the dev server running. The OpenAPI document is served at `/api/openapi.json`. Generate a key under **Developer API** and save the value when shown. Bearer credentials grant access to their owner's links and analytics only. Revoke them from the same screen. Never put a key into a public frontend environment variable.

```bash
BASE=http://localhost:5173
curl -X POST "$BASE/api/links" -H "Authorization: Bearer $LINKPULSE_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.org/launch","code":"launch","tags":["email"],"limit":100}'
curl -H "Authorization: Bearer $LINKPULSE_KEY" "$BASE/api/links?status=Active&sort=clicks&page=1"
curl -H "Authorization: Bearer $LINKPULSE_KEY" "$BASE/api/analytics?code=launch&unit=week"
```

Example creation response, abbreviated

```json
{
  "code": "launch",
  "url": "https://example.org/launch",
  "clicks": 0,
  "status": "Active",
  "protected": false,
  "tags": ["email"],
  "limit": 100
}
```

| Operation                    | Behavior                                                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| POST /api/links              | Send url and optional code, tags, description, campaign ID, password, limit, enabled or ISO expiry in expires              |
| GET /api/links               | Filter with q, tag, status, campaign, from, to. Sort by recent, oldest or clicks. Request page and size up to 100 per page |
| GET /api/links/{code}        | Owner-only detail                                                                                                          |
| PATCH /api/links/{code}      | Partial update. Set password, campaign, limit or expires to null to remove. Code stays stable                              |
| DELETE /api/links            | Send `{"codes":["launch"]}` with up to 100 codes                                                                           |
| POST /api/links/{code}/check | Resolve and check a public destination using HEAD. Status zero indicates blocked or unreachable                            |
| GET /api/analytics           | Optional code, from and to in YYYY-MM-DD and unit of day, week or month. Defaults to 30 days. Maximum 366 days             |
| GET /r/{code}                | Redirect or route to unlock, expired or missing page                                                                       |
| GET /preview/{code}          | Human-readable preview. Protected destinations are hidden                                                                  |
| GET /api/health              | MongoDB readiness and Redis availability                                                                                   |

Browser mutations require `X-LinkPulse: 1` and an allowed Origin when present. The browser session endpoints are under `/api/auth` and `/api/me`. The frontend refreshes expired access cookies and retries once. Session-only operations include campaigns, keys, activity and profile management. Guest POST requests to `/api/guest` accept only a URL and allow six attempts per 15 minutes per client address.

Errors use HTTP status and an `error` string. A duplicate alias returns HTTP 409 with `{"error":"Alias already taken"}`. Expect 400 for validation, 401 for missing credentials, 403 for prohibited scopes or origin, 404 for missing resources and 429 for throttling. General API traffic is limited to 150 requests per minute per IP per process. Redirects are limited separately to 600 per minute. Honor Retry-After.
