# Deployment

## Environment

Local npm scripts run Express in `backend`. Copy `backend/.env.example` to `backend/.env`. For Compose use `.env.example` at the repository root instead. In hosted environments use the provider secret settings. Never check in actual values.

| Variable            | Purpose                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| APP_URL             | Required in production. One exact public browser origin including scheme and non-default port. Controls cookie security, CORS, CSRF and reset URLs |
| DATABASE_URL        | PostgreSQL connection string. Required in production if no MongoDB URI is set                                                                      |
| MONGO_URI           | MongoDB connection string with database name. Takes precedence over DATABASE_URL                                                                   |
| JWT_SECRET          | Required in production. Generate at least 32 random bytes and keep stable. Development generates an ephemeral secret if unset                      |
| PORT                | Defaults to 4000 in Node, 3000 in the container. Use the platform port if assigned                                                                 |
| NODE_ENV            | Set to production for deployment                                                                                                                   |
| REDIS_URL           | Optional. Use redis:// locally or rediss:// with TLS. Blank disables caching                                                                       |
| SMTP_URL, MAIL_FROM | Set both for password recovery. Use authenticated SMTP with a verified sender, percent-encode user info and require TLS                            |
| TRUST_PROXY         | Verified number of trusted proxy hops. Default zero for direct traffic                                                                             |
| BLOCKED_DOMAINS     | Optional comma-separated domains. Subdomains are included                                                                                          |
| DEMO_PASSWORD       | Only used by the development seed. Never set in production                                                                                         |
| VITE_GITHUB_URL     | Optional public build-time link to the published project. Defaults to the LinkPulse repository                                                     |

Generate a secret on Windows or Unix with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Save the result privately. Never include the output in a ticket.

## Local Docker Compose

1. Install Docker Desktop or Docker Engine with Compose v2 and BuildKit.
2. Copy the root example to `.env`. Set JWT_SECRET and retain `APP_URL=http://localhost:3000`.
3. Run `docker compose up --build -d`. Visit `http://localhost:3000` and `/api/health`. Inspect `docker compose logs app` if startup fails.
4. Run `docker compose down` to stop. MongoDB uses a named volume. Do not remove it if you need the data.

This Compose file binds database ports to host loopback for development. For a remote deployment remove those port mappings, enable database authentication and TLS, terminate HTTPS at a trusted proxy and provide backups. The service runs as the unprivileged Node user. BuildKit uses temporary memory-backed build directories. Allow enough memory for npm and Vite.

## MongoDB Atlas and Redis

Create a cluster, a database-specific read/write user and an access list restricted to the service's egress addresses. Copy the SRV string, include the database name and encode credentials. Verify indexes after the first start. For Upstash use the Redis TLS connection string from the Redis client settings, not the HTTP REST URL or REST token. For self-hosted Redis restrict network access and configure ACLs. Test a redirect while Redis is unavailable in staging.

## Render

Connect the repository to a Docker web service using `render.yaml` or choose the Dockerfile manually. Use a free plan only when available and suitable. Set the database, public origin and secret in the dashboard. Configure optional services as above. Check the trusted proxy count against the actual network path. Start with a single instance. The same service serves the client, API, Swagger UI and short URLs. Set the health path to `/api/health`. Check deep links and real redirects before advertising the domain. Sleeping hosts may introduce cold starts.

## Full-stack deployment on Vercel

Import the LinkPulse GitHub repository into Vercel with the project root set to the repository root. Select the **Other** framework preset and Node.js 24. Keep the commands in `vercel.json`. Vercel builds the SPA into `frontend/dist` and packages Express as a Node.js function. The same origin serves `/api/*`, `/r/*` and `/docs/*`. The function shares a database connection pool across warm invocations and retries failed initialization on the next request.

Before serving traffic, configure the production environment under **Project Settings → Environment Variables**.

- Choose a database. For PostgreSQL, connect Neon and use the pooled `DATABASE_URL` with TLS. Leave all MongoDB variables unset. The [PostgreSQL adapter](../backend/src/postgres.js) creates a JSONB table and indexes at startup. It uses transactions and row locks for conditional updates. Some filtering and aggregation runs in Node.js, so measure memory use before scaling up traffic. Changing providers does not copy data.
- For MongoDB, set `MONGO_URI` to a hosted MongoDB connection string with a database name, or connect MongoDB Atlas storage that supplies `MONGODB_URI`. Restrict the database user to this database. Never use localhost or a browser-visible variable.
- Store a strong `JWT_SECRET` as a sensitive production secret. Use different secrets and databases for previews.
- Vercel supplies `VERCEL_PROJECT_PRODUCTION_URL` when system variables are enabled. Set `APP_URL` explicitly for a custom canonical domain. The application uses one trusted forwarding hop on Vercel by default.
- Redis and SMTP are optional. Leave their variables unset until configured. Memory rate limits are per instance. Configure edge limits for public abuse protection.

Redeploy after environment changes. Check `/api/health` for HTTP 200 and `ok: true`. Check `/docs/`, then create and open a guest link. The static frontend can load even if database configuration is missing. The function returns HTTP 503 when it cannot initialize.

The [production smoke test](../.github/workflows/production.yml) waits for the deployed revision and checks the homepage, health, guest session and API documentation. It can be rerun from GitHub Actions after updating settings. The health response distinguishes three startup failures without exposing connection details.

- `configuration` means the server is missing a usable database URL, application origin or signing secret. The API also recognizes `MONGO_URL` and `MONGODB_URL`.
- `database` means the driver could not connect or initialize indexes. Check connectivity, TLS and database permissions.
- `runtime` means the server module failed to load. Check the function bundle and runtime logs.

## Release checklist

Run the CI commands, verify HTML and health checks, create an account, verify mail delivery, shorten a controlled public destination and confirm click tracking. Review [security](../SECURITY.md), abuse reports, rate limits, third-party data licenses, privacy text and retention obligations. No external provider is provisioned by these files.

## Publishing the Git repository

The owner can run `npm run publish:github` from a clean checkout of this project's main branch using a GitHub CLI session with permission to create public repositories, push workflow files and edit repository metadata. The command is specific to LawishBhatia2501/LinkPulse. It verifies the signed-in account, creates the repository if missing, checks existing history and uses a normal push. It never force-pushes. A Git bundle can be cloned with `git clone LinkPulse.bundle LinkPulse`. In a fresh bundle clone, rename its local bundle remote with `git remote rename origin bundle` before publishing. Check the Actions tab for the final result.
