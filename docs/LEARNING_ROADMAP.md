# Seven days to explain ResumeIQ

Use the [handbook](INTERVIEW_HANDBOOK.md) alongside a local checkout. Work with synthetic data on a private practice branch. Spend 20 minutes tracing code, 40 minutes making and testing one change, then five minutes explaining it without notes.

## Day 1 · Product and React

Read README, frontend/src/main.jsx, App.jsx, pages/Analyzer.jsx and layouts/Workspace.jsx under frontend/src. Draw the public and authenticated route tree. Trace context updates and lazy imports. Explain how the user moves from upload to evidence.

**Lab.** Add a temporary character counter to the job input. Derive the count from existing state. Verify keyboard use and both themes at 375 and 1440 px. Save your route diagram.

**Self-check.** Which state survives refresh? What is the distinction between a prop and a context value here? Why does the browser never call FastAPI?

## Day 2 · Express and identity

Trace frontend/src/services/api.js, backend/app.js, backend/middleware/security.js and backend/routes/auth.js. Draw POST login through bcrypt, cookie issuance, GET me and logout. Study middleware order, promises, validation and error mapping.

**Lab.** Extend backend/tests/api.test.js with a missing custom-header case. Predict the status before running npm.cmd --prefix backend test. Record only route and status.

**Self-check.** Why check a session version after JWT verification? What is the difference between a 401 and 403? What does CORS leave to the server?

## Day 3 · MongoDB and Mongoose

Read backend/models/index.js, intelligence.js and studio.js under backend/models, backend/routes/profile.js and DATABASE_DESIGN.md. Trace ObjectId references, unique indexes, ownership and revisions.

**Lab.** Simulate two edits from one revision on a disposable profile. Verify one conflict. Draw the records surviving report deletion versus account erasure.

**Self-check.** Why combine userId and createdAt? What does a transaction add? Why must a second user's ID never be sufficient to read a report?

## Day 4 · FastAPI and documents

Read ai-service/app/main.py, document.py under the same directory and ai-service/tests/test_pipeline.py. Follow request validation, process isolation, native extraction, OCR and errors.

**Lab.** Run the native and scanned fixtures. Compare whitespace, confidence and elapsed time. Create a malformed fixture and verify a controlled rejection. Keep only synthetic samples.

**Self-check.** When does OCR help? Why bound pixel count and file size separately? What can go wrong with multi-column PDFs?

## Day 5 · Retrieval and scoring

Trace ai-service/app/language.py, skills.json, matching.py, eligibility.py, scoring.py and scoring.json. Read ATS_ALGORITHM.md. Derive TF-IDF, cosine similarity and the effective weight denominator on paper.

**Lab.** Add an alias and a negative near-match fixture. Compare the same job in semantic and lexical mode, record fingerprints and explain the difference. Recalculate one row and the final total manually.

**Self-check.** Why does repeated JavaScript fail to prove Java? Which weights disappear? Can a strong project resolve an explicit graduation mismatch?

## Day 6 · Generation with evidence

Read ai-service/app/providers.py, studio.py and exporter.py, backend/routes/studio.js, frontend/src/pages/Tailor.jsx and Builder.jsx. Follow the approved IDs into a child version.

**Lab.** In ai-service/tests/test_studio.py extend a mocked selection with an unknown ID or unsupported metric. Verify denial. Export a long approved entry, recover the text and inspect the page break.

**Self-check.** Which facts can reach Gemini? How does ranking differ from training? What happens after an underlying fact changes?

## Day 7 · Operations and interview

Read render.yaml, ai-service/Dockerfile, backend/config/env.js, scripts/smoke.mjs, SECURITY.md and DEPLOYMENT.md. Review secret boundaries, health, cost, cold starts and rollback.

**Lab.** Run the release checks in TEST_REPORT.md locally. In a separate local session stop only your test AI process and inspect the degraded health flags. Restore it, rehearse the five-minute demo and answer five questions per difficulty.

**Self-check.** Why might /readyz succeed while uploads fail? Which steps still need cloud access? What would you monitor without recording applicant content?

Finish with a one-page architecture drawing, a tested patch, a scored example, an error trace and a spoken explanation of your own contribution.
