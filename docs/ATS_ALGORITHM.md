# ResumeIQ Estimated ATS Compatibility Score

## Version 2.1.0

Explicit alternatives such as React, Angular or Vue.js count once. One recognized option satisfies the group. Keyword coverage uses one representative option. Lexical and semantic relevance can still differ between options. Duty comparison removes heading prefixes and near duplicates using normalized token overlap. The report labels related work as partial when similarity is at least 70% of the active match threshold but below it. This presentation heuristic does not add points. Mandatory skills still require explicit mentions. Optional external detail extraction cannot change deterministic scoring.

## Earlier release evaluation

Observed 2.0.0 digest 69c523352197 and all-MiniLM-L6-v2/dc0faf588fd23522 locally. See [evaluation](TEST_REPORT.md). For future calibration label passage pairs, split by candidate and role to avoid leakage, freeze weights and thresholds, then report held-out errors by role, scan type and language. Compare versions in the same mode.

Hiring systems use different methods. This engineering estimate does not guarantee shortlisting. The weights are design choices without empirical hiring calibration.

## Calculation

See ai-service/app/scoring.py, function analyze, and scoring.json. Each raw value is a fraction in [0,1], displayed as a percentage. Effective weight is 100 × configured weight / sum of applicable weights. Contribution is raw fraction × effective weight. Add contributions rounded to four decimals and display the total to two decimals. A non-applicable component has null raw score and zero effective weight. Missing evidence for a stated criterion earns zero.

| Component | Base | Measurement |
|---|---:|---|
| Required skills | 30 | Distinct explicit mandatory skills present / required. Exclude if none recognized. Preferred and unclassified skills appear separately and can affect keyword coverage |
| Experience and projects | 20 | Fraction of up to 12 unique duties with a relevant project, internship or work passage. Without duties use up to 12 required skills. Exclude when neither exists |
| Semantic similarity | 15 | Mean best positive cosine across work queries, up to 20 required competencies and title versus summary when both exist. Missing candidates count zero. Exclude without queries or embeddings |
| Keyword coverage | 10 | Fraction of distinct normalized job terms found. Exclude with no terms. Exclude common labels and labeled company, location and pay lines |
| Formatting | 10 | Start at 100 and deduct 20 per distinct measured concern, floored at zero. DOCX page estimate alone incurs no penalty |
| Education and qualifications | 10 | Supported explicit education and certification clauses divided by applicable clauses. Exclude with no recognized requirements |
| Completeness | 5 | Four equal checks for readable contact, education, known skills and practical work |

Formatting checks include repeated lines, concentrated keywords, extraction warnings, absent contact, unusual characters and unclear headings. A keyword repeated at least six times and above 8% of normalized tokens is flagged. Set coverage, binary term frequencies, unique passages and word deduplication limit repetition benefits. They cannot establish whether a claim is true. Evidence lists for keywords show at most 60 terms per side.

## Worked examples

An observed synthetic Python project example returned raw percentages of 100, 100, 93.47, 100, 100, N/A and 100. The active weight is 90. Using the displayed numbers gives (30 + 20 + 15 × 0.9347 + 10 + 10 + 5) × 100 / 90 = 98.91. This is a deliberately simple test fixture. An unrelated or very short posting can leave few criteria active, so always inspect applicability.

Cosine is the dot product divided by the product of vector lengths. For vectors [1,2] and [2,1] the result is 4 / (√5 × √5) = 0.8. In the actual MiniLM test, the duty “Responsibilities: Built a prototype with Python” and project “Built a prototype with Python” produced 0.8693, above the configured 0.42 threshold. Similarity is a relation between passages. It cannot establish a mandatory credential.

## Reproducibility and limits

Algorithm labels include version 2.0.0 and a digest of the matching, parsing, eligibility and scoring source and configuration. Model labels include a digest of ONNX and tokenizer bytes or binary-tfidf-v1. Restart after changing configuration. Pin runtime versions and hardware for numerical comparisons. Change the version when changing behavior.

eligibility.assess evaluates explicit statements separately. A missing year or ambiguous evidence returns insufficient information. A resume stating graduation in 2025 against a 2026-only requirement fails that check even at a high score. Never convert grades between scales. Current rules favor labeled lines, English and literal qualifications. They cannot reliably resolve equivalencies, alternatives, overlapping employment periods or implicit work authorization. Explicit demographic lines are filtered using common English terms, with no identity inference. Review all findings manually. Do not use this tool for automatic candidate rejection.
