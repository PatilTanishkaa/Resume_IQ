# Verification · 2026-12-17

## Phase 4 · Windows · 17 December 2026

Final runs from root with README prerequisites. Earlier results below are historical.

| Command | Observed result |
|---|---|
| `npm.cmd --prefix backend test` | 1 lifecycle integration suite passed, zero failed or skipped. Includes owner isolation, quota and service failures, decisions and purge |
| `npm.cmd --prefix frontend run build` | Vite 7.3.8, 2,329 modules in 3.15 s. Entry JS 349.56 kB (115.34 gzip), previously 388.54 (126.01 gzip). Career 6.73, Analyzer 16.24, Studio 21.80 kB. CSS 17.95 kB |
| `.\.local\node_modules\.bin\eslint.cmd --config scripts/eslint.config.mjs frontend/src backend scripts` | Configured rules passed. No separate frontend unit suite |
| `npm.cmd --prefix frontend audit --audit-level=high` and `npm.cmd --prefix backend audit --audit-level=high` | Both reported zero known vulnerabilities |
| From ai-service, `.\.venv\Scripts\python -m unittest discover -s tests -v` | 17 passed in 8.536 s on rerun, zero failed or skipped. Native and scanned PDF, DOCX, PNG/JPEG, OCR, labels, eligibility, semantic and fallback modes, authorization, mocked providers and exports |
| From ai-service, `.\.venv\Scripts\ruff check app tests` and `.\.venv\Scripts\python -m pip check` | Both passed |
| `node scripts/smoke.mjs` | Exit 0, Edge 1440×850 and 375×850, real three services and isolated standalone MongoDB. Allow a rate-window pause between sizes |
| `.\ai-service\.venv\Scripts\python scripts/benchmark.py` | One diagnostic below |

| Requested steps | Local evidence and limits |
|---|---|
| 1–4 | Passed landing, protected redirect, invalid form, registration, login, session restoration, light/dark and profile editing |
| 5–11 | Passed invalid upload handling, synthetic PDF, review, skill import, job, evidence, separate eligibility, history, reuse and foreign denial. OCR separately tested |
| 12–15 | Passed local retrieval, rejection, reset, unsupported edit denial, approval, source preservation and new version. External selection mocked |
| 16–18 | Passed comparison, builder opening, duplication and PDF/DOCX download. Python verified text recovery. Preview fidelity and editor variants only partially checked |
| 19 | Passed JD-only report and favorite. Search mocked |
| 20–21 | Passed linked application create/edit/delete and logout/login. Privacy and account deletion exercised. API checks wrong password, expired access, purge and unaffected control user |

Initial erasure returned 500 due to missing secure import. Extended UI journey later hit 429 during repeated list fetches. Corrected import, narrowed refreshes and let rate window expire between runs. Reran successfully with limits enabled.

17 synthetic resume/job pairs include software, analytics, sales and customer success. TP 33, FP 0, FN 0. Precision, recall and F1 each 1.00 on these vocabulary-aligned skill labels only. Tests cover repeatability, bounds, weights, missing criteria, aliases, stuffing and eligibility. Strong fallback fixture scored 100 with semantic and qualification criteria omitted. Semantic example scored 98.91 with a 0.8693 Python project passage. Different modes are unsuitable for measuring tailoring gains. Browser example showed 90.78 alongside an eligibility mismatch.

| Stage | Seconds | Process RSS after (MiB) |
|---|---:|---:|
| Native | 0.016 | 62.6 |
| Scan | 0.457 | 76.7 |
| First semantic | 7.536 | 271.1 |
| Warm semantic | 0.426 | 284.3 |

Sequential in-process readings exclude HTTP and peak child memory. No live Gemini, Brave, Atlas, Docker or Render checks due to missing credentials/tooling. No physical phone, sustained load, full browser outage or comprehensive accessibility test. See [release gates](DEPLOYMENT.md).

### Repository review

Both working and staged whitespace checks passed with git -c core.safecrlf=false diff --check and the equivalent --cached command. node scripts/check-secrets.mjs checked 110 inputs including the local build, repository files, index and commit changes without a match. This is a heuristic screen. Relative Markdown links resolved and the handbook contained 20 chapters and 75 numbered questions. Parsed render.yaml locally as YAML. Render schema and Docker image validation remain pending.

## Phase 3

Baseline before integration was one passing Node suite and 12 passing Python tests. After implementation, unittest discovery ran 17 tests with no skips. Ruff, pip check, local ESLint and the Vite production build passed. Vite transformed 2327 modules. git diff --check passed. The existing local MongoDB integration suite passed with new assertions for studio authorization, foreign references, missing confirmation, atomic usage limit exhaustion after an unavailable provider, unsupported and unconfirmed content, draft export denial, parent preservation, duplicate restoration, unsafe URLs and application CRUD.

test_studio.py exercises mocked generation, invalid model JSON, quota failure, draft and foreign exclusion, injected job text, ungrounded employers, education, skills, dates and numbers, source attribution and absent research. PDF and DOCX were rendered for each template with 65 synthetic linked entries and validated by re-extraction. This tests text preservation, not every font or visual layout.

The extended scripts/smoke.mjs passed with headless Edge at 1440×850 and 375×850. It starts the actual three services with generated test secrets and disposable local MongoDB data. It covers the earlier authenticated upload, analysis and history flows plus local suggestions, rejection, reset, invalid edit, approval, source retention, rescoring, PDF and DOCX downloads, foreign suggestion and export denial, version duplication, JD-only company research and favorite, application creation, status change and deletion. Selected screens were checked for horizontal overflow. A shared browser context and role-based dropdown selection fixed automation errors. A genuinely broken empty listing URL path was corrected and regression tested.

No Gemini or Brave credentials were detected. No live provider request, cloud database, deployment or accessibility audit is claimed. No production candidate data was used.

## Phase 2

Tested on Windows, Python 3.13, Node 24 and local MongoDB. See README for commands. No Atlas credentials, production Render services or real candidate information were used.

## Observed results

| Check | Observed result |
|---|---|
| Python unittest discovery | 12 passed, zero skips on final run. Includes real OCR via the internal PNG endpoint, scanned PDF, PNG and JPEG, native PDF and DOCX, locked PDF, size and page guards, unsupported input, unavailable OCR, schema and service key checks |
| Matching | Both quantized MiniLM and explicitly mocked unavailable encoder exercised. Repeated calls compared complete result dictionaries. Checked score bounds, non-applicability, aliases, stuffing, missing information and mismatch |
| Ruff and pip check | Passed with no outstanding lint findings or broken installed requirements |
| Backend node --test | One local integration suite passed, covering authentication, profile isolation, unauthorized analysis routes, invalid input and unavailable Python |
| Vite production build | Passed, 2322 modules transformed |
| JavaScript lint | Local ESLint configuration passed on frontend/src, backend and scripts |
| scripts/smoke.mjs | Passed at 1440×850 and 375×850 in headless Edge. Real Vite, Express, FastAPI and a disposable local database. Tested Phase 1 flows and native PDF upload, explicit skill import, review, job extraction, analysis, separate mismatch, favorite, reload, history, repeated analysis ID, cross-account read/delete/analyze rejection, false PDF signature and deletion |
| Configuration | Model helper verified installed tokenizer, quantized model and English traineddata checksums. Git ignores local environments and artifacts. No generated backend signing or service secrets found in scanned Git-visible files |

The smoke suite pauses 61 seconds between browser sizes to keep both loopback users within the normal shared IP limit. Python tests were rerun after additional input guards. No production load testing, penetration audit, assistive technology validation, full deployment rehearsal or fresh-machine model download rehearsal was performed.

## Synthetic evaluation

ai-service/tests/test_pipeline.py defines 17 synthetic resume and job pairs. They cover strong and weak software matches, frontend, full stack, data analysis, business analysis, customer success, sales, fresher projects, missing skills, aliases, Java versus JavaScript, stuffing, absent evidence, graduation mismatch, phrases and unrelated tokens. Separate document fixtures exercise scans and malformed input. No personal data from real applicants was used.

Micro evaluation counts distinct canonical resume skill labels per fixture. Across the 17 fixtures, TP = 33, FP = 0, FN = 0. Precision = TP / (TP + FP) = 1.00. Recall = TP / (TP + FN) = 1.00. F1 = 2TP / (2TP + FP + FN) = 1.00. The cases were written against this vocabulary and reuse a template. They test implementation consistency only. These metrics do not estimate production extraction accuracy, employer ATS behavior, semantic calibration or hiring outcomes.

## Observed example

The Data Analyst fixture with Python, SQL, a project building reports and graduation in 2025 was compared to a posting requiring Python and SQL, preferring Tableau and specifying graduation in 2026. Algorithm 2.0.0-69c523352197 and all-MiniLM-L6-v2/dc0faf588fd23522 produced 90.78 / 100. Raw component percentages were 100, 100, 71.34, 60, 100, N/A and 100. Both mandatory skills matched. Tableau was absent. The separate graduation assessment returned “Does not meet requirement” with both source lines.

## Limitations and next validation

Validate a held-out, consented corpus across formats, industries, multilingual content, ambiguous qualification alternatives, negations, mixed layouts and imperfect scans before drawing broader conclusions. Benchmark memory, upload abuse controls, distributed rate limiting and cascade cleanup under production conditions.
