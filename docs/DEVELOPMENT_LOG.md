# Development log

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
