# Grounded retrieval

## Release scope

Local ranking passed with fictional profile data. Optional external selection used test doubles. Account removal erases profile, reviews and versions. Editing a profile does not erase historical snapshots.

The Master Career Profile remains the authoritative career record. User confirmation and independent verification remain separate. backend/routes/studio.js facts() reads only the authenticated owner's profile and filters unconfirmed entries. Each stored subdocument has a stable ID, section, fields, source, timestamps, confirmation and independent verification flag. Ownership comes from the enclosing profile. Retrieval sends the minimum internal projection and Python checks userId and confirmed again.

## Ranking

ai-service/app/studio.py retrieve() treats one career record as one chunk. It parses the job with language.job(), optionally filters by section, then ranks by three times the number of required skill matches, plus preferred matches, plus the fraction of target tokens shared, plus cosine similarity when MiniLM is available. The target combines title, skills and duties. matching.vectors uses the same cached encoder as ATS. A vector embedding represents text as numerical coordinates, making cosine useful for proximity even with different wording. Truncation and vocabulary gaps can reduce recall. Lexical ranking remains available without embeddings.

The service takes at most 12 candidates out of 200. One bounded profile fits in memory without a shared vector index. This avoids maintaining stale vectors or cross-user search filters. The engine can rank low-relevance entries when few facts exist. Review them before approval. Narrow the section to reach items outside the first twelve.

## Generation boundary

suggest() builds compact and labeled alternatives from complete confirmed fields. Gemini receives a system instruction and a separate JSON payload containing role, normalized job skills, up to five responsibility excerpts and indexed candidate variants. Personal information entries are excluded. Common email, URL and phone patterns are masked and strings truncated. Other identifying details can remain. The user must opt in for each external generation.

providers.Generator defines a replaceable adapter. Gemini first checks configured model metadata for generateContent, then requests a JSON plan containing only indexes and variant choices. Pydantic rejects extra fields, out-of-range indexes and invalid variants. The service checks membership and uniqueness and renders locally. This is constrained generation. It supports model-driven content selection, ordering and phrasing choice without accepting unrestricted prose. A new provider should return the same Plan plus usage and pass the same tests.

The local path uses deterministic variants with lexical or semantic ranking. It requires no LLM key. Semantic proximity helps prioritize evidence but cannot verify employers or numbers. Neither method establishes the truth of a user's claims. Profile text may itself contain misleading instructions or incorrect information. Treat both as untrusted.

## Limits and cache

Express persists one review per user and analysis. Reopening restores decisions. Explicit regeneration replaces the review after confirmation. A SHA-256 revision over the reviewed text and confirmed fact projection prevents stale decisions being applied. Snapshots preserve approved changes after regeneration. Daily counters reserve an external operation before sending it. A failed attempt can count toward quota. Token counts reflect successfully parsed provider responses only. This is operational monitoring, not a billing ledger.
