# Development log

## 2026-12-18 - Workflow refinement

Added searchable profile inputs and array compatibility, automatic upload, four-step navigation, owner-scoped deduplication, optional consent-based Gemini job details with deterministic fallback and version 2.1.0 alternative-aware matching. Replaced the technical report with filterable requirements. Kept source entries by default with explicit replacement, added builder visibility controls and refreshed browser checks. External extraction used mocked provider responses. Only the Deloitte role and company were available, so its fixture is synthetic.

## 2026-12-17 · Phase 4

Reviewed staged and working code. Added erasure, privacy disclosure, production validation, upload limits, stale review checks, probes and route splitting. Fixed erasure and refresh regressions. Expanded synthetic tests and recorded screenshots and timings in TEST_REPORT.md. Added Docker, Render, audit, handbook, portfolio and daily labs. Local review only.

## 2026-12-17 · Phase 3

Preserved the pre-existing uncommitted Phase 2 work and verified the baseline. Added app/providers.py, studio.py and exporter.py, the owned studio models and router, five frontend pages, dashboard integration, documentation and synthetic tests. ReportLab 4.5.1 was installed in the service virtual environment.

Selected constrained Gemini planning over unrestricted generation to retain exact evidence checks. The browser requests optional provider access explicitly. No configured Gemini or search credentials were detected. Local templates use the existing ranking model. Company reports separate JD evidence and unverified public excerpts. ATS uses the existing deterministic service. Retained extracted source text and separate immutable content snapshots while keeping original binaries ephemeral.

Fixed invalid optional listing URLs causing server errors. Updated smoke automation for multiple tabs and accessible dropdown targeting. Final checks passed with 17 Python tests, one expanded backend integration suite, lint, production build and browser runs at desktop and mobile widths. See TEST_REPORT.md for coverage and exclusions. No deployment, interview handbook, commit or push.

## 2026-12-17 · Phase 2

Rechecked Phase 1 against local MongoDB and FastAPI before changing the application. Integrated bounded in-memory uploads, disposable parser processes, native extraction and English Tesseract OCR, source-preserving review, explicit skill import, rule-based job extraction, editable taxonomy, lexical retrieval, local quantized MiniLM, versioned scoring and independent eligibility. Added owned resume, job and report collections with history, favorites, duplicate reuse and deletion. Integrated a five-step analyzer with the existing protected layout and themes.

The initial dependency download was blocked by sandbox networking. Installation completed in the project environment after approval. Vite required access beyond the sandbox to resolve its config. The installed tokenizer required compilation before encoding. Corrected the adapter and verified actual semantic inference. The first combined browser run ended during the second deletion check. Spacing out the runs for the per-IP rate window and checking HTTP status explicitly produced two passing browser flows.

Final local results include 12 Python tests, one backend lifecycle suite, Ruff, pip check, JavaScript lint, Vite build and Edge desktop and mobile workflows. See TEST_REPORT.md for details and test boundaries. The AI helper verified local files. The compact model directory is active by default. A separate ignored full-size model download was left unused. No Atlas or Render verification, Git commit or push. Generation, research and RAG remain deferred.

## 2026-12-17 · Phase 1

Started with only .git on main, no commits and origin pointing at https://github.com/PatilTanishkaa/Resume_IQ.git. No previous repository was used. Local versions were Git 2.47.1.windows.1, Node 24.21.0, npm 11.19.0, Python 3.13.5 and pip 26.3.

Implemented independent frontend, backend and ai-service components. Added ignored local configuration with generated secrets, a setup helper, development instructions and design documentation. No commit, push or deployment was performed.

- frontend/src/App.jsx gates workspace routes. Providers.jsx restores sessions and persists theme. Career.jsx renders the dashboard and profile editor using the API contract. Landing.jsx distinguishes current and future functionality.
- backend/server.js connects MongoDB and waits for indexes. app.js installs HTTP middleware. routes/auth.js handles account operations. routes/profile.js owns revision-aware replacement and deletion. validators/profile.js defines sections, validation and completion. services/ai.js probes the internal service.
- ai-service/app/main.py provides authenticated health and safe JSON errors. No AI model or document processing dependencies.
- scripts/setup.mjs initializes ignored local environments once. scripts/smoke.mjs runs isolated services and real browser flows.

### Results

| Check | Outcome |
|---|---|
| Vite production build | Passed, 2320 modules transformed |
| ESLint source checks and Ruff | Passed after removing an unused Python suppression. ESLint used a workspace-local configuration under ignored .local |
| Local MongoDB integration | One lifecycle test passed with registration, normalization, duplicate rejection, CSRF, authentication, logout replay rejection, profile creation, editing, conflict detection, deletion and isolation |
| Python | Three health and error tests passed. Switched to HTTPX ASGITransport to avoid a deprecated test adapter. pip check passed |
| Live services | Express, Vite and Uvicorn started. Express reported MongoDB and authenticated AI health true |
| Headless Edge | Passed at 1440×850 and 375×850. Checked redirect, theme across reload, signup, restored dashboard, project creation and edit, confirmation reset, logout, login and horizontal overflow on selected views |
| Git | All three local environment files ignored. Generated signing and service keys absent from scanned Git-visible files |

The first browser run timed out on cold startup. The next run found an encoding issue in the draft selector. Increasing startup allowance and matching the draft text independently of punctuation resolved these test issues. Smoke services were stopped after testing.

### Open items

Atlas credentials and Render deployment were unavailable for verification. Browser checks cover representative workflows, not every field, assistive technology or deployed cookie policy. The profile editor saves explicitly. Users should save before navigating away. Profile deletion retains the account. Independent verification, consent workflows, file storage and AI features are deferred.

Before Phase 2, review cookie scope and CSRF, JWT version revocation, owner-scoped queries, unique indexes, optimistic concurrency, typed service contracts and provenance of confirmed facts.
