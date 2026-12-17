# Security boundaries and account lifecycle

- Express requires the existing HttpOnly JWT, mutation origin and custom header. New routes scope reads, foreign keys, saved decisions and downloads to the session identity. X-Account detects stale tabs. MongoDB queries use server-built filters and validated IDs.
- The browser receives no provider secrets. Keep AI_SERVICE_KEY, GEMINI_API_KEY and BRAVE_API_KEY in the internal environment. Avoid logging payloads, responses, prompts or URLs containing secrets. Use TLS and private networking. Keys should have narrow quotas and be rotated after exposure.
- Gemini and search are separate opt-ins. External context can contain employers, dates and identifying descriptions even after pattern masking. Review provider policies before enabling either. External services and hosting can incur charges or enforce limits.
- Only fixed HTTPS provider hosts receive outbound requests. Redirects and inherited proxy settings are disabled. Provider traffic uses bounded reads and timeouts. Search URLs are user-opened citations, never backend fetch targets. HTTPS listing validation rejects credentials and invalid URLs. Do not extend this into arbitrary URL retrieval without a dedicated egress policy.
- Treat all uploaded text, JD content, provider output and snippets as data. Gemini cannot invoke tools, issue database writes or supply final prose. Restrict choices, recheck evidence and require separate user approval. React escapes plain text. PDF markup is escaped and DOCX links are explicit.
- The per-user studio rate window is 50 requests per minute. AI_DAILY_LIMIT defaults to ten external operations per provider per UTC day, separate from ATS. The rate window is process-local. Use a shared limiter for multiple instances.
- Reviews are removed when their source is deleted. Job deletion removes company research. Removing versions detaches application and child references. Independently saved versions preserve evidence, scores and text until separately deleted. Application notes and copied company names remain until the application is deleted. Daily counters contain counts only. Individual record cascades are sequential.

## Release controls

Settings requires current password and literal DELETE. backend/routes/auth.js checks bcrypt, purges all owned collections and clears the cookie. Missing users invalidate unexpired tokens. Production wraps account purge in a MongoDB transaction. Standalone cleanup removes login last to permit retries. middleware/security.js rejects concurrent erasure and authenticated writes in one API process. Aborted requests receive a three-minute grace period. Test long-running operations, failures and replica transitions before scaling.

Use independent signing and service keys, exact HTTPS origins and TLS Atlas SRV configuration. Production uses a __Host- cookie. API middleware specifies no-store. Deletion removes matching persisted report caches. Provider retention, backups, local downloads and browser memory are separate. Set contact, retention and restore procedures before launch. ResumeIQ does not train models on uploads.

Run node scripts/check-secrets.mjs from root after building. It checks patterns and configured values without printing them. Review assets, history and changes manually too. On exposure revoke affected credentials and investigate privately.
