# Database design

Express connects through MONGODB_URI and waits for model initialization before listening. A fresh database receives two collections. Both use MongoDB ObjectIds and Mongoose createdAt and updatedAt timestamps.

| Collection | Fields and indexes |
|---|---|
| users | name, trimmed lowercase email with unique index, excluded-by-default bcrypt passwordHash, integer version for session revocation |
| career_profiles | unique indexed owner referencing users, embedded facts, __v optimistic concurrency counter |

One profile per account makes a bounded profile replacement atomic. The server accepts at most 200 entries and 256 KiB per request. Each entry has a UUID unique within the profile, a section, a map of allowed text fields, manual source, timestamps, optional confirmedAt and independentlyVerified defaulting to false. Dates in career fields use YYYY-MM-DD. One project and its descriptions constitute one fact. Skills are separate entries. Personal information and preferences allow one entry each.

Use profile ID plus fact ID to refer to an entry and preserve the profile revision for future generation. A revision combines document ID and __v, so deleting and recreating a profile cannot silently reuse a previous revision. PUT replaces the array. Omission removes a fact. Changing a fact resets confirmation in the editor and requires a new attestation for confirmed status. Confirmed entries can still lack independent verification. No external evidence pipeline exists yet.

## Proposed collections only

All future records should have owner, timestamps and an owner plus createdAt index for history. Validate referenced ownership on every operation.

| Collection | Proposed fields and additional indexes |
|---|---|
| resume_documents | storageKey, contentHash, mime, size, parseStatus, consentAt, expiresAt. Index owner and hash |
| job_descriptions | employer, title, text, sourceURL, capturedAt. Index owner and employer |
| analysis_reports | resumeVersionId, jobId, scoreComponents, evidence, algorithmVersion. Index owner and jobId |
| resume_suggestions | reportId, factIds, before, after, rationale, decision. Index reportId and decision |
| resume_versions | documentId, revision, profileRevision, factIds, structuredContent. Unique owner, documentId and revision |
| company_reports | company, sources, citations, retrievedAt, expiresAt. Index owner and company |
| applications | jobId, resumeVersionId, stage, history, nextActionAt. Index owner and stage |
| usage_records | operation, windowStart, count. Unique owner, operation and windowStart for atomic increments |

Keep files in private encrypted object storage with short-lived authorized access. Validate type, cap sizes, scan files and expire temporary artifacts. Document deletion must purge objects, extracted data, embeddings and dependent outputs according to published retention rules. Account deletion needs reauthentication, immediate session revocation, cascading cleanup and a disclosed backup expiry window. Phase 1 only deletes profiles.
