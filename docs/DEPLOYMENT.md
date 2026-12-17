# Render release runbook

Status on 17 December 2026 — configuration prepared locally. No public deployment, live validation, paid plan, production DB or provider test. Keep the repository private. Use a disposable staging database before accepting personal data.

## Choose capacity first

Consult [Render pricing](https://render.com/pricing) and [free instance limits](https://render.com/docs/free) before confirming anything. The reviewed free web tier offers 512 MB per service. Two continuously active web services would need about 1,440 instance hours in a 30-day month, exceeding the shared 750 free hours. Idle services can spin down after 15 minutes and take about a minute to wake. Static hosting also has usage allowances. Check current bandwidth, build, account and billing limits. The included free blueprint is a demo starting point only.

With explicit owner approval a 512 MB Starter API ($7/month) and 2 GB Standard AI worker ($25/month) would put compute at about $32/month before database, custom domains, traffic, provider or other fees. Do not enable paid resources by default. Check current dashboard pricing. One local process reached 284 MiB after warm matching. A parser child, OCR raster buffers and concurrent requests require additional headroom. Benchmark the deployed image with synthetic concurrent scans before enabling SEMANTIC=auto. The blueprint disables semantic matching, so expect lexical mode and reweighted scores. Keep one API instance and one Python worker.

## Prepare and deploy manually with the Blueprint

1. Review the entire pending diff including staged work and new files. Run the [release tests](TEST_REPORT.md). After owner review commit privately and push to the approved branch. Grant Render access only to this repo. Review the [Blueprint specification](https://render.com/docs/blueprint-spec) and validate render.yaml in the dashboard before sync. Do not sync if the preview requests paid services without approval.
2. Create a separate Atlas project/database and database user scoped to read/write that database. Choose a nearby region, enable TLS and require authenticated access. Use the Atlas Drivers SRV string with database name and encoded credentials in MONGODB_URI. Restrict access to the Express service's outbound IP ranges from Render Networking. If unknown, let the first API connection fail closed until ranges are known, then redeploy. Test a transaction and rollback on the actual cluster. Set and disclose backup and restore retention.
3. Prefer sibling HTTPS domains, e.g. app.example.org and api.example.org under one owner-controlled domain. In Render choose New → Blueprint, select the private branch and root render.yaml. Supply FRONTEND_ORIGIN as the exact UI origin, VITE_API_URL as the API origin plus /api, AI_URL as the Python HTTPS origin without path or trailing slash and MONGODB_URI as above. If names are not yet assigned, use reserved https://pending.invalid origins (append /api only to the Vite value), then replace them with actual assigned endpoints before testing. Keep secrets out of the static service.
4. Review three service definitions below. Confirm only the authorized free configuration. Attach custom domains in Settings, add the DNS records Render displays, wait for TLS and check the canonical origin. Update dashboard values set via sync:false directly after initial sync. Change blueprint-managed variables in the blueprint. Manually deploy AI, API, then rebuild UI with its final URL. Auto deploy is disabled.
5. Leave CROSS_SITE=false with sibling domains. Production cookies are host-only, Secure, HttpOnly, Path=/ and SameSite=Lax. Separate onrender.com hosts may require CROSS_SITE=true (SameSite=None, Secure), and browsers may still block third-party cookies. Prefer sibling domains or a tested same-origin reverse proxy. Keep the exact Origin, X-ResumeIQ header and credentialed CORS. Test both legitimate and denied origins. Verify TRUST_PROXY_HOPS=1 against the actual trusted proxy path and observed client rate limits. Adjust if topology differs.
6. Keep provider keys unset for initial validation. For separate opt-in tests set GEMINI_API_KEY and GEMINI_MODEL using a supported bare model ID, optionally GEMINI_TEMPERATURE and GEMINI_MAX_TOKENS, and BRAVE_API_KEY only in AI. Set AI_DAILY_LIMIT in Express. Review vendor retention, consent and quotas first. Rotate secrets using dashboard controls and coordinate restarts of both services when changing AI_SERVICE_KEY.

| Service | Settings and expected behavior |
|---|---|
| resumeiq-ai | Docker, repository context, ./ai-service/Dockerfile, generated AI_SERVICE_KEY, MAX_FILE_MB=5, MAX_PAGES=8. Starts python -m app.main on HOST=0.0.0.0 and injected PORT. /livez is public. /health and /internal require X-Service-Key |
| resumeiq-api | Node 24, backend, npm ci --omit=dev then npm start. NODE_ENV=production, generated JWT_SECRET and AI_SERVICE_KEY imported from AI, MAX_FILE_MB defaults to 5. /readyz depends on MongoDB. /api/health probes Python separately |
| resumeiq-ui | Static, frontend, Node 24, npm ci && npm run build, ./dist, rewrite /* to /index.html. Limit connect-src to the final API origin once known |

For manual service creation use the same settings and two independent random secrets of at least 32 characters. Copy only the shared service key between AI and Express. See [web ports](https://render.com/docs/web-services), [health checks](https://render.com/docs/health-checks) and [SPA rewrites](https://render.com/docs/redirects-rewrites).

## Image rehearsal and verification

From the repository root with Docker available, use a temporary service key supplied through the shell environment.

```sh
docker build -f ai-service/Dockerfile -t resumeiq-ai:review .
docker run --rm -p 127.0.0.1:8000:8000 -e AI_SERVICE_KEY -e SEMANTIC=off resumeiq-ai:review
```

- Confirm public /livez succeeds, unauthenticated internal requests fail, /readyz returns 200 and /api/health has both flags true after warm-up. Test an intentional AI outage in staging. The API must still support profile access.
- On phone and desktop check static refresh, TLS, mixed content, CORS, registration, reload, logout and invalidated cookies. Inspect bundles for secrets. Use two fictional accounts to check foreign IDs.
- Follow the [browser sequence](TEST_REPORT.md), including a native and scanned document, save and reload after restart, confirm fallback labeling, download and re-extract both formats. Separately verify consent and quota errors if providers are enabled.
- Delete the test account and verify zero owned records across ten collections plus a surviving control user. Exercise transaction failure and retry. Observe memory, cold/warm latency, parser timeouts, 429s and 5xx counts without recording request bodies. Record actual service URLs and results privately.
- On failures pause public traffic, disable optional providers and redeploy the last reviewed compatible commit for each service. Recheck probes and session behavior. Preserve evidence without personal data. Reconcile partial writes and deletions before any restore. Never restore erased accounts from backups without a reviewed erasure process.
