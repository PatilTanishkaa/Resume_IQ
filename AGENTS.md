# ResumeIQ engineering guide

Help early-career applicants maintain an accurate career history and eventually tailor resumes without inventing experience. Keep the platform free with reasonable usage limits. Respect the current phase. Read README and docs before changes.

## Boundaries
- frontend/src contains Vite React pages, reusable components, layouts, authentication/theme contexts and the Axios client. Use ES modules, named domain functions, accessible JSX, Tailwind and shared CSS tokens. Keep the light default, persistent dark option, Inter and Lucide. Test small screens and keyboard access. Label previews, upcoming tools and empty states honestly.
- backend owns identities, permissions, validation, persistence and orchestration. Keep routes thin, middleware reusable, Mongoose models in models and integrations in services. Use Express 5 async errors. Return JSON data or error.message under /api. Reject unknown write fields, cap payloads and use appropriate HTTP status codes.
- ai-service/app owns stateless FastAPI processing and Pydantic contracts. Use Python type hints and Ruff. Only add parser, NLP, scoring, retrieval, provider or generator packages when explicitly scoped. Never expose internal keys to the browser.
- docs records product scope, design, database and actual tests. Update with each material change.

## Invariants
- Derive ownership from authenticated sessions. Scope all private reads and writes. Preserve unique indexes, timestamps, fact IDs and revision checks. Never accept verification metadata from clients.
- Keep secrets in ignored environments, sample files blank of secrets, tokens in HttpOnly cookies. Restrict origins, require mutation headers, rate limit, avoid logging personal content, credentials or raw exceptions.
- Future generation requires consent and confirmed source facts. Cite stable fact IDs and retain provenance. Never invent metrics, roles or skills. Keep independent evidence distinct from user confirmation.
- Inspect status first, preserve user work, avoid destructive Git operations, never push without approval. Work in small testable increments. Prefer component-local dependencies.
- Done means lint, affected unit and integration tests, production build and browser checks completed with actual outcomes recorded, privacy and authorization reviewed, setup reproducible and docs synchronized. Disclose missing credentials and untested paths. Never equate local tests with Atlas verification.
