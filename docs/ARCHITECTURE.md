# Architecture and API

## Phase 3

Studio.jsx loads data for Tailor, Builder, Research or Tracker. The authenticated Express router backend/routes/studio.js validates references, allocates provider usage, persists decisions and owns versions. The service boundary remains Express to FastAPI via authenticated requests. Existing ATS scoring has no dependency on Gemini or web search. Provider access is optional and scoped to individual user actions. See RAG_ARCHITECTURE.md, RESUME_TAILORING.md and COMPANY_INTELLIGENCE.md.

React Router → Axios → Express → MongoDB. Express → authenticated FastAPI document processing and scoring. Each service builds independently. Local MongoDB and Atlas use the same models. Browsers never call Python. ATS scoring is deterministic.

Analyzer.jsx coordinates upload, job submission and report display before linking to Tailor and AnalysisReport.jsx renders evidence. backend/routes/intelligence.js enforces authentication, ownership and upload consent before orchestration. backend/services/intelligence.js validates Python JSON with Zod before persistence. The API probes the algorithm and model fingerprint for the cache, then requests scoring only on a miss. FastAPI uses typed Pydantic boundaries and runs the file parser in a separate process. See API_REFERENCE.md, AI_PIPELINE.md and ATS_ALGORITHM.md.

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

FastAPI is stateless. Production uses authenticated HTTPS with redirects disabled. Confirmed facts are scoped before ranking. External selection and search require separate opt-ins.

## Release flow

```mermaid
sequenceDiagram
  actor Student
  participant UI as React
  participant API as Express
  participant DB as MongoDB
  participant AI as FastAPI
  Student->>UI: Review resume and job
  UI->>API: Analyze owned IDs with cookie
  API->>DB: Verify identity and sources
  API->>AI: Check scoring fingerprint
  API->>DB: Find owner report
  opt Cache miss
    API->>AI: Score reviewed text and job
    AI-->>API: Evidence and eligibility
    API->>DB: Save validated analysis
  end
  API-->>UI: Private report
  Student->>UI: Review suggestions
  UI->>API: Apply decisions
  API->>DB: Recheck source and confirmed facts
  API->>AI: Recalculate score
  API->>DB: Save version lineage
  API-->>UI: Comparison and downloads
```

React defers Career, Analyzer and Studio. Express /readyz isolates DB readiness from optional AI availability. Python /livez does not warm the model. See [deployment](DEPLOYMENT.md).
