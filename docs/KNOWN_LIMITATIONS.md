# Release boundaries

- Local verification only. Atlas, Docker, live providers, Render and public browser behavior remain unverified. See [audit](AUDIT.md) and [test matrix](TEST_REPORT.md).
- English rules can miss novel vocabulary, negation, ambiguous degree alternatives and multi-column reading order. OCR can misread dates. Similarity can be high without qualification. No employer score, independent fact verification or interview prediction.
- Generation uses constrained choices. Unsupported edits require a profile correction. Export checks text, with no guarantee of identical pagination, glyph coverage or appearance across viewers. Original binary files cannot be recovered.
- Company claims depend on supplied text and optional search snippets. No network scraping, referral import, autonomous submission or salary prediction.
- Single API instance with in-memory throttles and mutation guards. Disconnected operations can outlive a guard. Individual record cascades can partially complete. No shared locks, durable worker queue or automatic backup erasure. Histories have bounded selectors.
- One desktop browser engine at two widths. No accessibility certification, representative accuracy evaluation, sustained load testing or independent penetration review.
- Future priorities include shared throttling, deletion reconciliation, cursor pagination, held-out calibration and consent-driven referral import. No production availability promise.
