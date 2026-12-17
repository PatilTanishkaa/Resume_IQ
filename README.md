# ResumeIQ

**One profile. Every opportunity.**

Students applying to several roles need a way to change emphasis while keeping claims consistent. ResumeIQ maintains a confirmed career profile, explains which job requirements have supporting passages and saves human-approved resume versions.

**Status** · Local release candidate. [Observed test results](docs/TEST_REPORT.md) and [open release gates](docs/AUDIT.md). No verified public URL.

## From profile to application

1. Create an account, enter projects and confirm the facts you can support.
2. Upload a PDF, DOCX, PNG or JPEG. Paste a job description after automatic extraction. Uploads do not confirm profile facts.
3. Inspect required skills, formatting, relevant passages and separate eligibility checks. The ResumeIQ Estimated ATS Compatibility Score is a weighted estimate. It cannot guarantee shortlisting.
4. Review suggestions retrieved from confirmed facts, approve changes, compare scores and export a child version as PDF or DOCX. The builder supports two templates.
5. Inspect job-based company information and track the application. Optional provider actions require consent.

## Architecture

```mermaid
flowchart LR
  Web[React / Vite / Tailwind] -->|Credentialed REST| API[Express / Node]
  API -->|Mongoose| DB[(MongoDB)]
  API -->|Service key| AI[FastAPI / Pydantic]
  AI --> Parse[PyMuPDF / DOCX / Tesseract]
  AI --> Match[TF-IDF / optional MiniLM]
  AI -->|Optional selection| G[Gemini]
  AI -->|Optional search| S[Brave]
```

- **frontend/src** contains React Router, context, Axios, layouts and pages. **backend** holds Express middleware, routes, Mongoose models, services and integration tests.
- **ai-service/app** implements parsing, language rules, scoring, retrieval and generation. **scripts** holds setup, evaluation and browser checks. **docs** holds technical and learning guides.
- [REST APIs](docs/API_REFERENCE.md) cover auth, profile, resumes, jobs, ATS reports, tailoring, versions, companies and applications. Express owns persistence. Python processes bounded requests.
- [Scoring](docs/ATS_ALGORITHM.md) weights mandatory skills 30%, experience/projects 20%, semantic similarity 15%, keyword coverage 10%, formatting 10%, education 10% and completeness 5%. Applicable weights are normalized. Lexical fallback is labeled. Eligibility stays separate.
- Original file bytes are discarded. Extracted text and saved versions persist until deleted. Read /privacy and [security](docs/SECURITY.md) before using personal data. Cookie sessions, origin checks and owner queries protect access.

## Actual local screens

Synthetic test account, desktop Edge. [Mobile landing](docs/screenshots/landing-375.png) · [Mobile evidence](docs/screenshots/analysis-375.png) · [Mobile review](docs/screenshots/tailor-375.png)

![ResumeIQ landing](docs/screenshots/landing-1440.png)
![Analysis evidence](docs/screenshots/analysis-1440.png)
![Tailoring review](docs/screenshots/tailor-1440.png)

## Optional integrations and upgrades

Keep existing .env files. Run `ai-service\.venv\Scripts\python -m pip install -r ai-service/requirements-dev.txt` in PowerShell for ReportLab and the production HTTP client. Start the same three services below. Local ranking, exports, job-based company reports and tracking work without provider credentials.

For optional Gemini selection, configure GEMINI_API_KEY and GEMINI_MODEL in ai-service/.env. Use a bare model ID from the [official catalog](https://ai.google.dev/gemini-api/docs/models) with [structured output](https://ai.google.dev/gemini-api/docs/structured-output) and generateContent support. The adapter checks [model metadata](https://ai.google.dev/api/models) before generation. Optional GEMINI_TEMPERATURE and GEMINI_MAX_TOKENS default to 0.1 and 2048. BRAVE_API_KEY enables optional search. Set AI_DAILY_LIMIT in backend/.env for each external integration (default 10 per UTC day). Restart after configuration. Never put these keys in frontend variables.

Read [retrieval](docs/RAG_ARCHITECTURE.md), [tailoring](docs/RESUME_TAILORING.md), [research](docs/COMPANY_INTELLIGENCE.md) and [security](docs/SECURITY.md) before using external services.

## Local development on Windows

Use Node 24, npm 11, Python 3.13, Git and a running local MongoDB instance or an Atlas development database. Run the following from the repository root for a fresh checkout.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
python -m venv ai-service/.venv
.\ai-service\.venv\Scripts\python -m pip install -r ai-service/requirements-dev.txt
node scripts/setup.mjs
python scripts/fetch_models.py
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

Visit http://localhost:5173 and use localhost consistently for the frontend and API. Check http://localhost:5000/api/health for both booleans. FastAPI listens on 127.0.0.1:8000 and requires service authentication except for /livez. Use npm.cmd --prefix backend start for production startup.

## Environment

Existing Phase 1 checkouts should run npm.cmd --prefix backend ci, update the AI virtual environment from requirements-dev.txt and run python scripts/fetch_models.py. Keep existing secrets. Model setup uses public downloads and checks hashes. The service works in lexical mode without MiniLM. OCR requires English Tesseract data. See [AI setup](docs/AI_PIPELINE.md).

Set MAX_FILE_MB on both backend and AI service (default 5, maximum 10). AI settings include MAX_PAGES (8, maximum 30), SEMANTIC (auto or off), MODEL_DIR and TESSDATA_DIR (both default to ../.local/compact from ai-service). Use one AI worker initially. Provision Linux OCR and model assets separately before deploying semantic mode. For Render, build from a context containing scripts and ai-service if using the model helper.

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
npm.cmd install --prefix .local playwright eslint@9 eslint-plugin-react globals prettier
.\.local\node_modules\.bin\eslint.cmd --config scripts/eslint.config.mjs frontend/src backend scripts
node scripts/check-secrets.mjs
node scripts/smoke.mjs
```

Tests require local MongoDB on 127.0.0.1:27017, even when the application uses Atlas. Integration and smoke suites create and remove randomly named test databases. Browser checks use installed Edge by default, with BROWSER_CHANNEL override, and ports 15173, 15000 and 18000.

## Deployment and limitations

Follow the [Render and Atlas runbook](docs/DEPLOYMENT.md) for render.yaml, root-context Docker builds, cookie domains, probes, cost and rollback. Test before publishing. [Troubleshooting](docs/TROUBLESHOOTING.md) covers common failures. [Known limitations](docs/KNOWN_LIMITATIONS.md) include OCR errors, English vocabulary, resource limits and unverified live services. Future work includes independent calibration, pagination and distributed deletion coordination.

## Read next

- [20-chapter technical handbook](docs/INTERVIEW_HANDBOOK.md)
- [Seven-day learning roadmap](docs/LEARNING_ROADMAP.md)
- [Portfolio kit](docs/PORTFOLIO_CONTENT.md)

- [Scoring and worked examples](docs/ATS_ALGORITHM.md)
- [Document and matching pipeline](docs/AI_PIPELINE.md)
- [API reference](docs/API_REFERENCE.md)
- [Test report](docs/TEST_REPORT.md)

- [Product scope](docs/PRODUCT_SPEC.md)
- [Architecture, authentication and API](docs/ARCHITECTURE.md)
- [Collections and retention](docs/DATABASE_DESIGN.md)
- [Implementation and verification](docs/DEVELOPMENT_LOG.md)
- [Engineering conventions](AGENTS.md)
