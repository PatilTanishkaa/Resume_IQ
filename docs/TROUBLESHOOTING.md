# Troubleshooting by boundary

| Symptom | Check first | Safe recovery |
|---|---|---|
| Direct URL 404 or stale API origin | Static rewrite and built VITE_API_URL | Set /* → /index.html and rebuild with /api suffix |
| 401 on refresh | /auth/me, cookie rejection reason, HTTPS and account version | Use a consistent hostname and same-site domains. Sign in again after logout |
| 403 on write | Exact Origin, X-ResumeIQ=1 and credentials | Correct frontend origin, preserve CSRF checks. Check password for erasure |
| 409 on edit or removal | Revision, stale review or other active writes | Wait for saves, reload and reconcile before retrying |
| 413, 415 or 422 | Size, MIME, signature, encryption, pages, text and OCR | Export an unlocked, supported file within both service limits |
| 429 | IP and per-user windows or external quota | Wait for reset, check proxy hops and duplicate requests. Avoid replaying writes |
| /readyz fails | Process boot, Atlas SRV, database name, IP list and grants | Correct settings privately and restart. Keep TLS verification enabled |
| /livez passes but ai is false | AI_URL, matching key, cold start or authenticated probe timeout | Warm the service and retry health. Never put a service secret in Vite |
| OCR unavailable or lexical mode | Tesseract data, MODEL_DIR, TESSDATA_DIR, SEMANTIC and memory | Run scripts/fetch_models.py from root, check hashes, restart. Confirm mode before comparing scores |
| Provider errors | Consent, model metadata, quota and configured credentials | Use local selection or JD-only results. Do not paste provider payloads into logs |
| Export blocked | Draft flag, ownership, approved content and text verification | Save a reviewed version, inspect unsupported characters and retry |
| Browser smoke setup fails | Local MongoDB, Edge, .local tools, ports 15173/15000/18000 | Stop conflicting development instances and retry on a disposable database |

Record timestamp, route template, status, build revision and mode. Exclude bodies, account identifiers, cookies, full URLs and secrets. Escalate unexpected cross-account access immediately and pause affected services.
