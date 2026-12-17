# Database design

Express connects through MONGODB_URI and waits for model initialization before listening. Ten collections use MongoDB ObjectIds and Mongoose createdAt and updatedAt timestamps.

| Collection | Fields and indexes |
|---|---|
| users | name, trimmed lowercase email with unique index, excluded-by-default bcrypt passwordHash, integer version for session revocation |
| career_profiles | unique indexed owner referencing users, embedded facts, __v optimistic concurrency counter |

One profile per account makes a bounded profile replacement atomic. The server accepts at most 200 entries and 256 KiB per request. Each entry has a UUID unique within the profile, a section, a map of allowed text fields, manual source, timestamps, optional confirmedAt and independentlyVerified defaulting to false. Dates in career fields use YYYY-MM-DD. One project and its descriptions constitute one fact. Skills are separate entries. Personal information and preferences allow one entry each.

Use profile ID plus fact ID to refer to an entry and preserve the profile revision for future generation. A revision combines document ID and __v, so deleting and recreating a profile cannot silently reuse a previous revision. PUT replaces the array. Omission removes a fact. Changing a fact resets confirmation in the editor and requires a new attestation for confirmed status. Confirmed entries can still lack independent verification. No external evidence pipeline exists yet.

## Analysis storage and privacy

backend/models/intelligence.js adds these collections. Each record belongs to userId. A compound index on userId and descending createdAt serves the owner history without scanning other accounts. Use the session identity for every query, including deletes.

| Collection | Data and additional indexes |
|---|---|
| resume_documents | Sanitized filename, fileType, original extracted text, reviewed text, structured sections, source facts, metadata, confirmed flag and revision |
| job_descriptions | Submitted text, company, title, requirements and source lines. A correction creates a new job |
| analysis_reports | Resume and job references, title, company, score, components, matches, evidence, eligibility, formatting, recommendations, warnings, model, mode, algorithm and saved flag. Unique userId plus hash and secondary userId plus resumeId index |

The hash covers identity, source IDs, reviewed text, JD, extraction metadata and algorithm and model fingerprints. Reanalysis of unchanged records can reuse the result. A fresh upload or new job is a distinct record. Model version lookup requires an available service even for a cache hit. History reads are independent of Python.

Original file bytes are discarded after processing. Extracted text and job and report records remain private until explicitly deleted. Deleting a report preserves both sources. Removing either source deletes its reports. Cascade writes are sequential, so deployments requiring atomic cleanup should use replica-set transactions. Previous reports may retain prior text excerpts after corrections. Confirmed skill imports become separate profile facts with resume source and survive source deletion. Editing an imported fact changes its source to manual. Profile deletion does not delete analysis history. Account-wide deletion and backup expiry still need an operational policy.

## Studio collections

backend/models/studio.js uses the same owned helper as Phase 2. Each collection includes userId and a compound userId and descending createdAt index. The studio router validates ownership of linked inputs.

| Collection | Stored data and additional indexes |
|---|---|
| resume_suggestions | Unique userId and analysisId batch. Embedded UUID rows contain evidence, variants, decisions, status and reason. Includes revision fingerprint, provider and usage |
| resume_versions | Parent, job, source and analysis references, company, role, title, blocks, formatting, approved suggestion snapshots with IDs, draft status and optional score comparison. Index userId and jobId |
| company_reports | Job ID, company, title, requirements, dated source excerpts, notice and saved flag |
| applications | Company, title, jobId, versionId, analysisId, url, date, status and notes. Index userId and status |
| usage_records | Unique userId, kind and UTC day. Atomic reservation count and reported token count |

Uploaded binaries and rendered attachments are discarded. Version text survives individual source deletion. Account erasure covers all collections below. See [security](SECURITY.md) for backup limitations.

```mermaid
erDiagram
  users ||--o| career_profiles : owns
  users ||--o{ resume_documents : uploads
  users ||--o{ job_descriptions : submits
  users ||--o{ analysis_reports : receives
  users ||--o{ resume_suggestions : reviews
  users ||--o{ resume_versions : saves
  users ||--o{ company_reports : researches
  users ||--o{ applications : tracks
  users ||--o{ usage_records : consumes
  resume_documents ||--o{ analysis_reports : supplies
  job_descriptions ||--o{ analysis_reports : targets
  analysis_reports ||--o| resume_suggestions : grounds
  job_descriptions ||--o{ company_reports : informs
  resume_versions o|--o{ resume_versions : parent
  resume_versions o|--o{ applications : attaches
```

These logical relationships require explicit ownership checks. Profiles use owner and remaining child collections use userId.


## Workflow upgrade

Target roles, preferred locations, employment preferences and technologies accept legacy comma-separated text or structured arrays. The profile validator converts text on save and removes case-insensitive duplicates. New arrays preserve commas inside individual values. The Python tailoring boundary receives joined strings. Owner-scoped partial unique indexes cover SHA-256 identities for uploaded bytes and for trimmed job text plus external consent. Legacy rows without identities remain untouched. Re-uploading identical bytes retrieves the existing document including any edits.