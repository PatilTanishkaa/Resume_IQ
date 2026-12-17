# Resume tailoring and versions

## Release checks

On stale source conflict reload and regenerate before approval. Edge checks rejected unsupported edits, preserved the original, created a child and downloaded both formats. See [tests](TEST_REPORT.md).

1. Confirm accurate facts under Master Career Profile. Use Experience and its employment type for internships. Career preferences supply the summary or objective.
2. Open an ATS report and choose Tailor my resume. Choose a section or use the entire profile. Gemini is optional.
3. Tailor.jsx shows the source section alongside each proposed entry. Highlights indicate new wording. Suggestions are entries. An entry does not silently replace an entire existing section.
4. Accept, reject, reset or validate an edit. Only an exact supported variant passes studio.validate. To change a claim, update the profile, confirm it and regenerate. A manual edit remains unapproved until accepted. Individual approval is required. There is no blanket acceptance.
5. The summary lists the approved entries. Source entries stay by default. Select a single line under How to apply to replace it with an approved addition. The API checks that line against the original section and rejects conflicting replacements. Existing text is user-provided and may include facts absent from the profile. The source snapshot stores reviewed text. The original extraction remains in resume_documents. The Phase 2 privacy rule discards uploaded binary files, so original PDFs cannot be downloaded byte for byte.
6. POST /tailor/apply groups accepted entries by relevance with personal information first. It checks revision, ownership, decision and supported variant. The deterministic engine recomputes both scores using the same JD, algorithm, model and original extraction metadata. A mode change aborts comparison. The resulting score measures text changes with fixed layout assumptions. It does not measure the exported file layout. Reupload an export to measure its actual parseability. Eligibility appears separately. Lower scores remain visible.
7. Builder.jsx supports both templates, section visibility, section and entry ordering, removal, adding confirmed entries and changing font and margins. Edit verified details through the profile and deliberately re-add them. Saving creates a new record. Rename changes the label only. A duplicate of an unchanged version with the same job preserves analysis. Changing content detaches the previous comparison. Drafts require a final save before download. The A4 preview is continuous, with final pagination determined by the renderer.
8. exporter.py uses ReportLab flowables and python-docx paragraphs. Headings stay with adjacent content, HTTPS links use native link markup, and both formats use A4. Each result is re-read via PyMuPDF or python-docx. Non-whitespace text must match before bytes leave Python. This catches extraction loss but cannot establish visual fidelity in every viewer. Built-in PDF fonts have limited script coverage and Word may substitute fonts. Unsupported text can fail closed.

## Limitations

The current edit allowlist is intentionally strict and no arbitrary paraphrase is promoted to a verified fact. Review duplicated or conflicting information if retaining source entries. The builder does not modify the profile in place. Restore by opening an earlier version and duplicating it. Historical exports are independent of future profile edits. Removing the original or a report does not remove independently saved versions.
