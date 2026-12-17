# ResumeIQ API

## Sessions, deletion and probes

See [architecture](ARCHITECTURE.md) for login, logout, identity and profile CRUD. GET /readyz returns HTTP 200 or 503 based on DB connection. GET /api/health may return `{"data":{"database":true,"ai":false}}` during degraded processing. FastAPI GET /livez alone is public among processing and health endpoints.

POST /api/auth/register example

```json
{"name":"Demo Student","email":"student@example.invalid","password":"<unique password with 1 digit>"}
```

201 returns `{"data":{"id":"<ObjectId>","name":"Demo Student","email":"student@example.invalid"}}` and sets the HttpOnly cookie. Browser sends that cookie with the following request.

```http
DELETE /api/auth/account HTTP/1.1
Origin: https://app.example.org
X-ResumeIQ: 1
X-Account: <current user id>
Content-Type: application/json

{"password":"<current password>","confirm":"DELETE"}
```

200 returns `{"data":null}` and expires the cookie. Wrong password gives 403 with `{"error":{"message":"Check your password and try again."}}`. Invalid confirmation yields 400, expired cookie 401, active writes 409 and throttling 429.

## Phase 3 studio

All paths below start with /api. Use the same cookie and CSRF headers as the Phase 2 routes. Requests and responses are JSON except for downloads. The studio router runs before the generic resume ID handler.

| Endpoint | Contract |
|---|---|
| POST /tailor/suggestions | analysisId, optional section, external and replace booleans. Returns a batch with rows, mode and provider warning |
| GET /tailor/suggestions/:analysisId | Current user review or null |
| PATCH /tailor/suggestions/:batchId | suggestionId, action accept/reject/reset/edit and text for edits |
| POST /tailor/apply | analysisId, title, ordered approved UUIDs and optional retain boolean. Defaults to retaining source entries. Optional replacements maps approved IDs to zero-based source line indexes. Creates a source and a child with comparison |
| POST /resumes/versions | title, blocks of heading and entries, draft boolean, optional parentId, jobId, template, size and margin |
| GET /resumes/versions and GET /resumes/versions/:id | History and individual snapshot |
| PATCH or DELETE /resumes/versions/:id | Rename via title, or remove |
| GET /resumes/versions/:id/export?format=pdf | Verified binary PDF or docx attachment. Drafts rejected |
| POST /companies/research | jobId, company, confirmed true and optional external. Creates a dated report |
| GET /companies/reports and GET /companies/reports/:id | Research history and detail |
| PATCH or DELETE /companies/reports/:id | Toggle saved boolean or delete |
| GET or POST /applications | List or create. Supply company, title, status, optional ISO date, HTTPS url, notes and nullable jobId, analysisId, versionId |
| GET, PATCH or DELETE /applications/:id | Read, submit the full edited form or delete |

Studio lists return the latest 200. Phase 2 job and report selectors use the first 50. Internal authenticated POST routes are /internal/tailor/suggestions (includes retrieval), /internal/tailor/validate, /internal/companies/research and /internal/versions/export. The internal export returns base64 to Express. ATS recalculation reuses /internal/ats/analyze.

## Phase 2 analysis

See ARCHITECTURE.md for sessions and profile methods. All Express paths below begin with /api, require an authenticated cookie and use the data or error.message envelope. Mutations require the allowed Origin and X-ResumeIQ header set to 1. Send X-Account equal to the current identity to prevent stale tabs. It is required for imports. IDs are MongoDB ObjectId strings. Lists are newest first, up to 50 per request, with optional offset.

| Method | Path | Request and behavior |
|---|---|---|
| POST | /resumes/upload | multipart file and X-Store-Text header set to yes. Returns 201 with sanitized filename, original extracted text, normalized text, structured facts, metadata and revision __v |
| GET | /resumes | Resume history |
| GET | /resumes/:id | Read complete extraction |
| PATCH | /resumes/:id | text, confirmed boolean and revision equal to current __v. Rebuilds facts. Original extracted text stays immutable |
| POST | /resumes/:id/import-skill | skill from extraction, category from profile definitions, confirm true and revision. Adds one confirmed skill after explicit approval |
| DELETE | /resumes/:id | Remove resume and reports referencing it |
| POST | /jobs/analyze | text of 10–16000 characters. Returns a job and requirements. Optional external=true authorizes sending the posting to Gemini for additional verbatim details. Identical owner, text and external setting reuse the stored job. Submit corrected text as a separate record |
| GET | /jobs or /jobs/:id | History or full description |
| DELETE | /jobs/:id | Delete job and its dependent reports |
| POST | /ats/analyze | resumeId and jobId. Accepts owned extractions without changing confirmation. Returns stored report or reuses matching history |
| GET | /ats/reports or /ats/reports/:id | History or full score, passages, warnings, recommendations and eligibility |
| PATCH | /ats/reports/:id | saved boolean marks a favorite. All successful reports persist automatically |
| DELETE | /ats/reports/:id | Delete one report without deleting its sources |

Express verifies ownership on every access, validates requests and checks Python responses with Zod. Bad requests yield 400, missing identity 401, denied origins 403, unknown or foreign records 404, conflicts 409, size limits 413 or upload rejection 400, unsupported MIME/signature 415, unusable documents 422 and processing limits 429. Python failure yields safe 502 or 503 errors. The processing limit is 30 upload, review, job parse or analysis requests per user per ten minutes, in addition to the existing global limit.

## Internal FastAPI

All calls require X-Service-Key. Express sets a 45-second timeout per internal processing request and disables redirects. The browser does not receive this key.

| Method | Path | Input |
|---|---|---|
| POST | /internal/documents/parse?kind=pdf | Binary document. Other kinds are docx, png and jpeg |
| POST | /internal/documents/review | JSON text to restructure |
| POST | /internal/jobs/parse | JSON text for job extraction |
| GET | /internal/version | Algorithm and model fingerprint for cache selection |
| POST | /internal/ats/analyze | JSON text, jd and extraction metadata |
| GET | /health | Liveness only |

Pydantic checks input types, field bounds and response contracts. Only Express resolves IDs and stores results. See ATS_ALGORITHM.md for scoring interpretation.
