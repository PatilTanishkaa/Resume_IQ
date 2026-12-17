# Release audit · 17 December 2026

Scope includes working tree and pre-existing index on main (base 3b0beaf), local Edge, standalone MongoDB and Windows Python. No visibility or history changes. Findings describe a defensive code review and synthetic testing. A closed local defect can still require hosted verification.

| Priority | Observation | Resolution or gate |
|---|---|---|
| Critical | No confirmed critical defect in exercised paths. Production isolation and deletion have no live evidence | Hold public traffic until the staging checks in DEPLOYMENT pass |
| High | No account-wide removal or public retention explanation | Added Privacy and password-confirmed Settings erasure, owner purge, cookie clearing and concurrent mutation guard. Fixed missing secure import found by test. Local isolation passed. Atlas rollback remains a gate |
| High | Deployment could send credentials over unsafe origins or reuse signing secret | Production rejects non-HTTPS service/UI, insecure DB settings and identical secrets. Test real proxy, TLS and cross-site cookie behavior |
| High | Concurrent uploads consume memory and untrusted PDFs require native processing | Cap concurrent API uploads at three, bound parser process and thread environment. Container, concurrency, fault isolation and peak RSS still need staging tests |
| High | Tailoring must preserve approved evidence across source edits | Reject stale input. Unsupported edits denied and source retained in local flow. No independent credential verification |
| Medium | Repeated full list reloads hit real 429 in extended journey | Narrowed Studio and favorite refreshes, kept throttles enabled. History still capped at 50/200 with heavy snapshots |
| Medium | Large startup bundle, optional model latency | Lazy load Career, Analyzer and Studio. Measure cold paths and render loading states. Session restoration can delay public navigation |
| Medium | Unsupported hosting assumptions and weak probe separation | Added Docker, Blueprint and separate liveness/readiness checks. No hosted result |
| Medium | Cross-process coordination, backup expiry and privacy contact unresolved | Single instance only. Owner to set retention, contact, provider policy and restoration procedures before launch |
| Low | Outdated product copy and incomplete keyboard/menu affordances | Updated public copy, privacy links, Escape and accessibility attributes. Full keyboard, contrast and screen-reader review remains |
| Low | Dev tooling outside service manifests | Documented isolated .local tools. No runtime dependency removed on speculation. npm audit and pip check have limited scope |

## UI and code review

Landing, authentication and shell share the theme and navigation. Career uses explicit confirmation. Analyzer shows eligibility separately. My Resumes links back to saved material. Tailor, Builder, Research and Tracker share Studio fetching and error paths. Settings handles irreversible erasure. See TEST_REPORT for actions actually driven and screenshots. Preview pagination, very long text, all error variants, physical phones and accessibility conformance remain manual checks.

Reviewed Node middleware order, account version checks, owner filters and referenced IDs, validated Python contracts, model and provider loading, parser isolation, exports and dependency manifests. No additional parallel controller layer is needed. Duplicate refresh behavior was more consequential than splitting small route handlers. Python dependency compatibility checks do not constitute vulnerability scanning. Recheck native parser advisories, dependency licenses and transitive packages before distribution.
