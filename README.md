# ResumeIQ

**One profile. Every opportunity.**

Phase 1 includes a public website, account sessions, dashboard, Master Career Profile and internal health checks. Resume processing and generation are future work.

## Local development on Windows

Use Node 24, npm 11, Python 3.13, Git and a running local MongoDB instance or an Atlas development database. Run the following from the repository root for a fresh checkout.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
python -m venv ai-service/.venv
.\ai-service\.venv\Scripts\python -m pip install -r ai-service/requirements-dev.txt
node scripts/setup.mjs
```

Setup creates three ignored .env files using random, separate signing and service secrets. It refuses to overwrite existing files. Skip setup when already configured. On macOS or Linux use npm and ai-service/.venv/bin/python.

Open three terminals in the root. Start one service per terminal.

```powershell
Set-Location ai-service
.\.venv\Scripts\python -m app.main
```

```powershell
npm.cmd --prefix backend run dev
```

```powershell
npm.cmd --prefix frontend run dev
```

Visit http://localhost:5173 and use localhost consistently for the frontend and API. Check http://localhost:5000/api/health for both booleans. FastAPI listens on 127.0.0.1:8000 and rejects unauthenticated calls. Use npm.cmd --prefix backend start for production startup.

## Environment

| Service | Variables |
|---|---|
| frontend | VITE_API_URL including /api, VITE_PORT (5173 for dev). All VITE values are public |
| backend | MONGODB_URI (local resumeiq database by default), JWT_SECRET, FRONTEND_ORIGIN (exact scheme and host including nondefault port, no trailing slash), AI_URL, AI_SERVICE_KEY, PORT (5000), NODE_ENV, CROSS_SITE, TRUST_PROXY_HOPS |
| ai-service | AI_SERVICE_KEY shared only with Express, PORT (8000), optional HOST for network binding |

Use independent cryptographically random secrets of at least 32 characters. Never send keys through chat or store them in Git. For Atlas create a limited database user, restrict network access to approved outbound IPs, include the intended database name in the URI and store it only in the backend environment.

## Verification

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix frontend run build
Set-Location ai-service
.\.venv\Scripts\python -m unittest discover -s tests
.\.venv\Scripts\ruff check app tests
Set-Location ..
npm.cmd install --prefix .local playwright
node scripts/smoke.mjs
```

Tests require local MongoDB on 127.0.0.1:27017, even when the application uses Atlas. Integration and smoke suites create and remove randomly named test databases. Browser checks use installed Edge by default, with BROWSER_CHANNEL override, and ports 15173, 15000 and 18000.

## Render deployment checklist

1. Create an Atlas database and separate production secrets. Configure environment values in Render. Never upload local .env files.
2. For the Python web service use root ai-service, build `pip install -r requirements.txt`, start `python -m app.main`, HOST=0.0.0.0 and the platform PORT. Use a TCP probe if the health checker cannot supply X-Service-Key.
3. For Express use root backend, build `npm ci`, start `npm start`, NODE_ENV=production, the platform PORT and the HTTPS AI origin or private service address. Configure TRUST_PROXY_HOPS for the verified proxy chain so throttling uses the correct client IP.
4. For the static site use root frontend, build `npm ci && npm run build`, publish dist, set VITE_API_URL before building and rewrite /* to /index.html for SPA navigation.
5. Prefer HTTPS sibling domains under one registrable domain for the UI and API. Set FRONTEND_ORIGIN to the exact browser origin. Cross-origin requests require credentials and the allowed origin. Same-site production uses Secure, HttpOnly, host-only SameSite=Lax cookies. For genuinely cross-site deployments use CROSS_SITE=true for SameSite=None with Secure. Browser third-party cookie blocking may still prevent sessions. Test registration, reload and logout on the deployed domains.
6. Verify health, database connectivity, proxy configuration and authorization before public access.

## Read next

- [Product scope](docs/PRODUCT_SPEC.md)
- [Architecture, authentication and API](docs/ARCHITECTURE.md)
- [Collections and retention](docs/DATABASE_DESIGN.md)
- [Implementation and verification](docs/DEVELOPMENT_LOG.md)
- [Engineering conventions](AGENTS.md)
