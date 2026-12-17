# Architecture and API

React Router → Axios → Express → MongoDB. Express → authenticated FastAPI health check. Each service builds independently. Local MongoDB and Atlas use the same models. No browser AI endpoint, provider calls or document uploads exist.

## API

Success returns JSON with a data field. Errors contain error.message. All writes require Origin matching FRONTEND_ORIGIN and X-ResumeIQ set to 1. Use application/json for bodies. Cookies travel via Axios withCredentials. X-Account guards against stale tabs switching accounts and never grants access.

| Method and path | Contract |
|---|---|
| GET /api/health | database and ai booleans. Database outage returns 503. AI failure is degraded health so editing can continue |
| POST /api/auth/register | name, email, password. Returns 201 and starts a session |
| POST /api/auth/login | email, password. Returns public identity and a cookie |
| GET /api/auth/me | signed-in id, name and email |
| POST /api/auth/logout | invalidate all account sessions and expire the browser cookie |
| GET /api/profile | owned facts, revision, completion, sections, single-entry sections and categories. New accounts get an empty profile |
| PUT /api/profile | revision and complete facts array. Each entry supplies id, section, fields and confirmed boolean |
| DELETE /api/profile | JSON body with current revision. Retains account |
| GET /health on FastAPI | requires X-Service-Key. Returns ok and service |

Example first profile write

```json
{"revision":null,"facts":[{"id":"aed34eac-c4af-4fb9-8bd4-0b749bdcfc9a","section":"Technical skills","fields":{"Skill":"React","Category":"Frameworks"},"confirmed":true}]}
```

Use the returned revision for subsequent changes. Invalid input yields 400, missing sessions 401, origin rejection 403, duplicate or conflicting writes 409, large requests 413 and throttling 429. Registration and login share 20 attempts per IP per 15 minutes. General limit is 120 requests per IP per minute. Use a shared rate store before horizontal scaling.

## Design decisions

Passwords require 10 characters, a letter and a digit, capped at 72 UTF-8 bytes for bcrypt cost 12. JWTs expire after eight hours and include subject, issuer and user version. Middleware checks the signature and current database version. This adds a lookup but supports immediate all-device logout. Only the theme is persisted in localStorage. Public identity uses explicit field selection.

The API supplies field definitions to avoid drift between form sections and allowed input. Completion is the rounded percentage of six confirmed areas, counting projects or employment for practical work. It is independent of ATS performance.

FastAPI is stateless. Express checks its identity with a bounded timeout and no redirects. Use private networking or HTTPS. Before adding Gemini, define a provider-independent interface, consent and withdrawal flow, minimal data disclosure and source-grounded validation. Treat extracted text as untrusted. Future retrieval must enforce owner filters before searching and retain citations. See DATABASE_DESIGN.md for deletion requirements.
