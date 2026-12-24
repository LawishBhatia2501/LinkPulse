<div align="center">
  <img src="frontend/public/pulse.svg" width="76" alt="LinkPulse">
  <h1>LinkPulse</h1>
  <strong>Shorten Smarter. Track Better.</strong>
  <p>Short links, branded QR codes and first-party click analytics in one TypeScript workspace.</p>

![React](https://img.shields.io/badge/React-19-2463eb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Node.js](https://img.shields.io/badge/Node.js-24-347c3c)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791)
![MongoDB](https://img.shields.io/badge/MongoDB-8-13784c)
![Redis](https://img.shields.io/badge/Redis-7-c93535)
[![CI](https://github.com/LawishBhatia2501/LinkPulse/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/LawishBhatia2501/LinkPulse/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MIT-6252cf)](LICENSE)

**[Open LinkPulse](https://linkpulse-nine-omega.vercel.app)** · [Quick start](#quick-start) · [Screenshots](#application-screenshots) · [Architecture](#system-architecture) · [API](docs/api.md) · [Deployment](docs/deployment.md)

</div>

![Landing page with a guest URL form and interactive sample dashboard](docs/screenshots/landing.png)

## Project overview

A marketing team can attach a campaign to a short link, print a QR code, change the destination without reprinting it and compare the resulting traffic against the preceding period. A guest can create a simple short link without an account. Visit `/preview/{code}` to inspect a destination before continuing.

[Create an account](https://linkpulse-nine-omega.vercel.app/register) to save links and track clicks on the hosted app. [Sign in](https://linkpulse-nine-omega.vercel.app/login) to return to your dashboard.

### Engineering highlights

- [Redirect handling](backend/src/links.ts) checks link state when recording a click so simultaneous requests cannot both consume the last allowed visit.
- [Redis caching](backend/src/cache.ts) skips password-protected links and falls back to the database when Redis is unavailable.
- [Browser tests](e2e/linkpulse.spec.ts) exercise the full journey from publishing a link to inspecting analytics and downloading a QR code.

Built by [Lawish Bhatia](https://github.com/LawishBhatia2501) · [MIT license](LICENSE)

### Key features

| Workspace     | What you can do                                                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| My Links      | Choose an alias, edit a destination, add tags, set a password, limit clicks and schedule expiration. Search, filter, import CSV and bulk delete                |
| Analytics     | Compare total and unique clicks by day, week or month. Explore sources, devices, browsers, operating systems, approximate geography and peak hours. Export CSV |
| QR Studio     | Adjust colors, margins, dimensions and correction level. Add a logo, check the rendered code with a local decoder and export PNG or SVG                        |
| Campaigns     | Organize related links, compare lifetime clicks and build URLs with all five UTM fields                                                                        |
| Developer API | Generate and revoke scoped keys, check usage and try requests in Swagger UI                                                                                    |
| Operations    | Check destination health on demand, review account history, see expiry warnings and report abuse                                                               |

The responsive UI includes dark and light themes, keyboard navigation, a collapsible sidebar and a command palette. Press **Ctrl+K** or **⌘K** inside the workspace.

## Application screenshots

Captured in Chromium. The landing preview is illustrative. Signed-in screenshots use the optional development seed. Production accounts start empty.

![Overview with a 30-day comparison and traffic chart](docs/screenshots/dashboard.png)

<details>
<summary><b>My Links</b> · Filters, status and link actions</summary>

![Link management](docs/screenshots/links.png)

</details>

<details>
<summary><b>Individual analytics</b> · Clicks, visitors and export</summary>

![Link analytics](docs/screenshots/analytics.png)

</details>

<details>
<summary><b>QR Studio</b> · Customize and verify a code</summary>

![QR Studio](docs/screenshots/studio.png)

</details>

## Quick start

To host both the app and API on Vercel, follow the [full-stack deployment instructions](docs/deployment.md#full-stack-deployment-on-vercel).

Install **Node.js 24** with npm and **Docker Compose v2** or local MongoDB 8 and Redis 7. Open the project root in VS Code or a terminal. The following works with PowerShell on Windows 11, macOS and Linux.

```sh
npm ci
docker compose up -d --wait mongo redis
node -e "require('node:fs').copyFileSync('backend/.env.example','backend/.env',1)"
npm run dev
```

Open [localhost:5173](http://localhost:5173). Register a user, create a link and visit the copied URL. Return to Analytics. Charts refresh every 30 seconds while visible. The API listens on port 4000. The copy command preserves existing settings by failing if the file exists. Set a stable secret in `backend/.env` before relying on persistent sessions.

### Try the full flow

1. Check `/api/health` on the development server. A connected database returns `ok: true`. The separate `redis` flag shows whether caching is available.
2. Shorten `https://example.org/launch` as a guest. Replace `/r/` with `/preview/` in the short URL to inspect the destination before following it.
3. Register, create a new link with a custom alias, and visit it. Open Analytics to see the click, then download a QR code from QR Studio.

### Environment variables

| Setting                | Development                         | Production                                     |
| ---------------------- | ----------------------------------- | ---------------------------------------------- |
| APP_URL                | http://localhost:5173               | Public HTTPS frontend origin                   |
| DATABASE_URL           | Unset                               | PostgreSQL connection string for Neon          |
| MONGO_URI              | mongodb://127.0.0.1:27017/linkpulse | Private MongoDB or Atlas connection string     |
| JWT_SECRET             | Ephemeral when absent               | Required random secret, at least 32 characters |
| REDIS_URL              | redis://127.0.0.1:6379              | Optional TLS Redis URL                         |
| SMTP_URL and MAIL_FROM | Optional                            | Both required for email reset                  |
| TRUST_PROXY            | 0                                   | Set only for a verified proxy path             |

See [deployment and environment details](docs/deployment.md). The hosted app uses Neon PostgreSQL. Local development defaults to MongoDB. Set only one database URL. With Redis disabled, reads go directly to the database. No paid API is required for shortening, analytics or QR generation.

### Optional demo data

Set `DEMO_PASSWORD` in the local development environment to a unique password of at least ten characters and run `npm run seed` once on a fresh, disposable development database. Sign in with `demo@example.org` and that password. The script refuses production or non-local database URLs and does not overwrite an existing account. It creates 12 example links with sample events. Never run this seed against real user data.

### Docker setup

For the complete stack, copy the **root** `.env.example` to `.env`, set a random JWT_SECRET and run `docker compose up --build`. Visit [localhost:3000](http://localhost:3000). MongoDB persists to a named volume. The development servers and the combined server use different public origins.

## Technology stack

| Layer           | Components                                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Frontend        | React 19, Vite, TypeScript, Tailwind CSS, locally composed shadcn/ui-style Radix components, Framer Motion, Lucide, Recharts |
| State and forms | React Router, TanStack Query, Axios, React Hook Form, Zod                                                                    |
| API             | Node.js, Express 5, Mongoose, ioredis, JWT, bcrypt, Helmet, Pino, Nodemailer, Swagger                                        |
| Processing      | UAParser.js, geoip-lite, qrcode, jsQR, Papa Parse                                                                            |
| Verification    | Jest, Supertest, Vitest, Testing Library, Playwright, ESLint, Prettier, Docker and GitHub Actions                            |

## System architecture

```mermaid
flowchart LR
  Browser[React client] -->|JSON and cookies| Server[Express]
  Visitor[Short link visitor] -->|GET /r/code| Server
  API[Developer client] -->|Bearer key| Server
  Server -->|Local default| DB[(MongoDB)]
  Server -->|Hosted| PG[(Neon PostgreSQL)]
  Server <-->|Optional cache| Cache[(Redis)]
  Server -->|Password reset| Mail[SMTP provider]
  Server -->|302| Destination[Destination]
```

### URL shortening

```mermaid
flowchart LR
  A[Destination] --> B[Validate and rate limit]
  B --> C{Alias supplied?}
  C -->|Yes| D[Validate code]
  C -->|No| E[Crypto random Base62]
  E --> F[Insert with unique constraint]
  D --> F
  F -->|Success| G[Return code]
  F -->|Generated collision| E
  F -->|Alias conflict| H[HTTP 409]
```

### URL redirection and Redis caching

```mermaid
flowchart TD
  A[Short URL] --> B{Redis hit?}
  B -->|No or unavailable| C[Database lookup]
  B -->|Yes| D[Validate policy and access]
  C --> D
  D -->|Protected| E[Verify password]
  D -->|Unavailable| F[Missing or expired page]
  D -->|Allowed| G[Conditional increment]
  E -->|Accepted| G
  G -->|Version mismatch| H[Invalidate and retry once]
  H --> C
  G -->|Matched| I[Record owned event and redirect]
```

### Database architecture

```mermaid
erDiagram
  USER o|--o{ LINK : owns
  USER ||--o{ CAMPAIGN : manages
  CAMPAIGN o|--o{ LINK : groups
  LINK ||--o{ CLICK : receives
  USER ||--o{ API_KEY : issues
  USER ||--o{ REFRESH_TOKEN : holds
  USER ||--o{ ACTIVITY : generates
  USER ||--o{ NOTIFICATION : receives
```

### Analytics processing

```mermaid
flowchart LR
  A[Accepted visit] --> B[Parse device and referral host]
  B --> C[Local GeoIP and keyed visitor digest]
  C --> D[(Click events)]
  D --> E[Owner and UTC time filter]
  E --> F[Aggregate series and distributions]
  F --> G[Charts and CSV]
```

Unique visitors are estimates based on a per-owner keyed digest of IP and user agent. Raw IPs are omitted from click documents. Device changes, shared networks and bots can affect counts. Location is approximate. See [indexes, consistency and limitations](docs/architecture.md).

## Project folder structure

```text
frontend/src/      React screens, shared UI, request client and styles
frontend/tests/    Vitest component and QR checks
backend/src/       Routes, auth, storage adapters, caching and analytics
backend/scripts/   Development seed and benchmark
backend/tests/     Jest and Supertest with real local services
e2e/               Playwright browser workflows
docs/              Architecture, API, deployment and screenshots
.github/           CI workflow, issues and PR templates
```

## API documentation

Start the application, generate a key in Developer API and set `LINKPULSE_KEY` in your private shell. Example for Bash or Git Bash

```bash
curl -X POST http://localhost:5173/api/links \
  -H "Authorization: Bearer $LINKPULSE_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.org/product","code":"product"}'
```

The response includes the code `product`. Open `/r/product` to follow it. See [request and response examples](docs/api.md) or [local Swagger UI](http://localhost:5173/docs/).

## Tests and verification

Start MongoDB and Redis on their standard local ports. Tests use a process-specific MongoDB database and a separate `linkpulse_e2e` database. The browser suite launches the compiled application on port 4311.

```sh
npm run lint
npx prettier --check .
npm run typecheck
npm test
npm run build
node scripts/test-vercel.mjs
npx playwright install chromium
npm run e2e
npm run benchmark
```

The [CI workflow](.github/workflows/ci.yml) runs lint, formatting checks, type checks, frontend and backend tests, a production build and browser tests. It repeats the API and browser suites on PostgreSQL. To reproduce those runs, set `TEST_POSTGRES_URL` to a different empty, disposable database for each suite. The tests write fixtures.

## Performance benchmarks

One local run with Node 24, MongoDB 8 and Redis 7. Supertest made 20 warm-up requests and then alternated 100 requests per path to one owned link. Both paths include the guarded increment and event insert. Timings exclude the destination website.

| Path          |  Median |     p95 |
| ------------- | ------: | ------: |
| MongoDB only  | 4.09 ms | 9.05 ms |
| Redis enabled | 3.83 ms | 9.42 ms |

Redis had a lower median and higher p95 in this run. This single-machine sample does not establish a production throughput improvement.

## Security and deployment

Browser sessions use HTTP-only cookies, rotating refresh tokens, origin validation and an explicit request header. The API validates input and resource ownership. Passwords use bcrypt. API keys and reset tokens are stored as keyed digests. Link health checks validate every hop and pin the network connection to a screened IP. A reachable URL can still be unsafe.

Read [security and abuse reporting](SECURITY.md) and the [deployment guide](docs/deployment.md) for Render, Vercel, Neon, Atlas, Upstash and Docker. Review proxy trust and privacy obligations before public use.

## Roadmap

- Add durable event delivery and daily rollups for larger accounts.
- Add multi-instance throttling, richer abuse moderation and configurable data retention.
- Support custom domains and collaborative workspaces.

## Contributing and license

See [contributing](CONTRIBUTING.md) and the [changelog](CHANGELOG.md). Licensed under [MIT](LICENSE). Third-party libraries and GeoLite data retain their own licenses.
