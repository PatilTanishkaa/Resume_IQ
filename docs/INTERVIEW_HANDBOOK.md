# ResumeIQ interview handbook

Use a fictional applicant throughout. Asha has a confirmed Python project and a draft SQL course. She submits a Data Analyst job requiring Python and SQL, preferring Tableau and specifying graduation in 2026. Her resume states 2025. Work out what each layer can honestly say before looking at the report.

## 1. Product and problem statement

**Built.** Students often maintain several inconsistent resumes. A copied bullet loses context. A keyword tool can suggest SQL without knowing whether Asha knows SQL. ResumeIQ separates three kinds of evidence. The profile stores what she confirms, the upload records what a recruiter would read, and the JD describes what an employer wants. A match in one does not promote a claim into another.

Start at frontend/src/pages/Landing.jsx. AuthPage registers Asha. Career saves and confirms her project. Analyzer uploads, reviews and scores the resume. Tailor ranks the confirmed project and can leave SQL as a gap. Builder creates a PDF. Research records what the employer disclosed. Tracker records her application. Settings can delete the account. A score is a decision aid for the applicant.

**Trade-off and future work.** A single generated resume would need fewer steps. Separate review stages make errors easier to locate and changes reversible. Independent credential verification is future work.

**Say it.** “My key design decision was separating candidate evidence from job requirements. The job can change which facts are emphasized, but it cannot supply new credentials.”

## 2. System architecture

**Built.** MERN stands for MongoDB, Express, React and Node. React runs in the browser. Node runs the JavaScript API. Express maps requests to handlers. MongoDB stores documents. A separate FastAPI process exposes Python libraries over HTTP. A monorepo means the three applications share Git history, with independent dependencies and startup commands.

```mermaid
sequenceDiagram
  participant UI as Analyzer.jsx
  participant API as Express
  participant DB as MongoDB
  participant AI as FastAPI
  UI->>API: POST /api/ats/analyze with two IDs
  API->>DB: Authenticate and read owned inputs
  API->>AI: GET /internal/version
  API->>DB: Look up scoped input hash
  alt cached
    DB-->>API: Existing report
  else new
    API->>AI: POST /internal/ats/analyze
    AI-->>API: Structured score and evidence
    API->>DB: Upsert report and recheck sources
  end
  API-->>UI: JSON data
```

Read backend/app.js, backend/routes/intelligence.js, backend/services/intelligence.js, then ai-service/app/main.py. The browser provides IDs. Express constructs the actual scoring input from owned records. A direct browser call to Python would expose the internal key and let clients choose evidence without these checks.

**Trade-off and future work.** A Python-only monolith could reduce deployment overhead. Here the process boundary isolates package ecosystems and lets a profile remain available when scoring fails. It adds timeouts, network errors and two schemas. A durable asynchronous job queue could improve slow OCR requests later.

**Say it.** “The trust boundary is Express. FastAPI computes, MongoDB persists, and React displays the evidence.”

## 3. React and browser behavior

**Built.** In frontend/src/main.jsx, createRoot mounts a component tree. BrowserRouter observes the URL and supplies navigation state. JSX is syntax transformed by Vite into element creation calls. The expression `<Progress value={data.completion}/>` passes a number through props. A component computes a tree from props and state. Updating state schedules another render. React reconciles changed elements and preserves state by position and key.

**Follow one form.** In pages/Career.jsx the Entry component receives record and callback props. A field change clears its confirmation state. FormData gathers values at submission. The code trims strings, checks dates, and sends fields with the existing UUID. A failed save leaves the user in the editor. On success the server's response replaces local profile data. Contrast this with pages/Tracker.jsx where controlled inputs update a form object on every change. Controlled inputs are useful for a dependent job selector. Uncontrolled forms reduce state for simple submissions.

**Hooks and lifecycle.** useState stores values between renders. useEffect runs after a commit for work like an initial GET. Its dependency list controls reruns. context/Providers.jsx installs and removes an expiration listener. Omitting cleanup would accumulate listeners across mounts. useContext reads Auth and Theme without passing them through every layout. A theme change toggles a root CSS class and persists only the preference. No session token is read by React.

**Routing and API.** App.jsx distinguishes undefined user during restoration, null after an anonymous response and an identity object after success. Protected routes redirect to login. Workspace.jsx uses Outlet to render the active child. Suspense supplies a loading fallback while lazy imports fetch code. services/api.js uses withCredentials, a fixed mutation header, an environment-based base URL and interceptors. A JSON response shaped as {data: {score: 82}} resolves to the inner object. Downloads use Blob instead. A 401 from a private endpoint clears the active UI session.

**Styles.** index.css defines tokens for light and dark themes. Tailwind utilities such as md:grid-cols-2 apply layout above a breakpoint. A visible label, keyboard focus and disabled submit communicate state without depending on color. Studio.jsx initially fetches groups in parallel. Subsequent saves refresh the edited list only.

**Trade-off and future work.** Context is adequate for session and theme. A server-state library could deduplicate fetches across routes and cancel stale requests. Fine-grained memoization needs profiler evidence. The current automated viewport checks do not establish screen-reader conformance.

**Say it.** “A route guard prevents confusing navigation. Express authorizes every actual data request.”

## 4. Node, Express and API orchestration

**Built.** Node's event loop dispatches JavaScript callbacks. Awaiting a network promise suspends the handler while other requests progress. Synchronous CPU work would hold up unrelated clients. Asynchronous bcrypt uses a worker pool and expensive document work goes to Python.

Trace backend/server.js. It validates the environment, connects Mongoose, initializes indexes and starts listening. backend/app.js orders Helmet, CORS, CSRF, throttling, cookies, bounded JSON parsing, feature routers, 404 and the error handler. Order matters. For example /api/resumes/versions must reach studio before a generic /resumes/:id interprets versions as an ID.

A REST resource is addressed by a URL and acted on by a method. POST /applications creates. PATCH /applications/:id takes the full edited form here. DELETE removes it. The route callbacks serve as controllers. Separate service functions like internal() own transport concerns and Zod validation. Avoid inventing a controllers directory in your explanation.

Example: sending a ten-character JD to POST /api/jobs/analyze passes the minimum length test. Express calls /internal/jobs/parse with a service key. FastAPI checks a Pydantic model. Express validates the returned requirements and saves a Job with userId from the session. HTTP 201 indicates creation. An unrecognized request field fails strict validation before persistence. Express 5 forwards rejected async handlers to errors() in middleware/security.js. It maps expected errors to safe messages without returning a stack.

**Trade-off and future work.** REST is easy to inspect in DevTools. Multiple calls can be slower than a consolidated endpoint. Separating route controllers from services further would help as studio.js grows. A global queue and idempotency tokens are future options.

**Say it.** “I validate both incoming browser data and the response of the internal service. Trusting a network boundary would make malformed results persistent.”

## 5. MongoDB, Atlas and data ownership

**Built.** A document is a BSON record. A collection groups similar records. MongoDB is the engine. Atlas hosts it. Local tests use a standalone instance. Mongoose adds schemas, casting, model methods and index declarations. Read backend/models/index.js for the user and embedded profile, models/intelligence.js for owned(), and models/studio.js for the other five collections.

A MongoDB ObjectId identifies a document. A UUID identifies an embedded career fact across reorders. A profile revision combines profile ObjectId with __v. If tabs A and B read revision 3 and A writes revision 4, B's old revision is rejected with 409. The tab must reload and reconcile. Replacing a bounded array is convenient because one document write is atomic.

An application references a job, report and version. A reference is an ID, without automatic relational integrity. The API reads each referenced model under the same user and checks job consistency. A read such as `Version.findOne({_id: id, userId: sessionId})` prevents another account opening a copied URL. The same filter belongs on edits and deletes. A user ID supplied by the client is never authority.

A compound index {userId:1,createdAt:-1} groups an account's newest records. Unique owner on profiles prevents two concurrent first saves creating two profiles. Unique owner plus hash prevents duplicate analysis storage. Indexes cost memory and extra write work. Test proposed indexes with explain execution statistics before adding them.

**Trade-off and future work.** Relational tables offer strong foreign keys and joins for tracking. Embedded career records support variable sections and one-read editing. Separate growing histories avoid an unbounded profile. Cross-document cascades outside the production account deletion transaction still need reconciliation.

**Say it.** “ObjectIds identify resources. Owner filters authorize them. Indexes speed the queries and enforce selected uniqueness constraints.”

## 6. Authentication, authorization and privacy

**Built.** Inspect backend/routes/auth.js, config/env.js and middleware/security.js. Registration normalizes email and checks passwords for at least ten characters, a letter, a digit and at most 72 UTF-8 bytes. The byte cap prevents bcrypt input truncation. bcrypt.hash(password,12) generates a salt and a costly one-way verifier. Equal passwords can have different hashes. Login compares with bcrypt.compare. The hash is excluded from default projections and the public view returns only ID, name and email.

JWT signing protects integrity. Payloads remain readable by anyone holding the token, so no sensitive profile content belongs inside. The server checks issuer, HS256 signature, expiry, subject and stored session version. The cookie lifetime is eight hours. Logout increments the version so replay fails even if someone saved the old token. This costs a database lookup but supports all-device revocation.

HttpOnly blocks JavaScript cookie reads. Secure restricts production transmission to HTTPS. The production __Host- name, root path and omitted Domain bind it to the API host. SameSite=Lax works for same-site HTTPS siblings. Different subdomains are still different origins because an origin includes scheme, host and port. CORS controls browser access to responses. CSRF attacks exploit automatic cookies, so writes also check exact Origin and X-ResumeIQ. A malicious script already inside the allowed origin could still act, which is why React escaping and a restrictive content policy matter.

Rate limits reduce repeated login attempts and workload spikes. Secrets such as JWT_SECRET and AI_SERVICE_KEY must differ. Providers get separate private keys. The browser bundle contains only public configuration. Deleting an account requires password reauthentication, DELETE confirmation, cleanup and cookie clearing. Review the production transaction and local sequential fallback separately.

**Trade-off and future work.** Server sessions with a shared store simplify revocation. Distributed throttling, MFA, email verification and recovery require additional design. A local successful test is insufficient evidence for production cookie behavior.

**Say it.** “Authentication answers who is calling. Authorization checks which record they may access. CSRF checks whether the browser write came from our application.”

## 7. Document intelligence

**Built.** backend/routes/intelligence.js handles a single Multer memory buffer. A filename ending in .pdf alone proves little. Extension, MIME and signature must agree. The actual parser then checks structural validity. FastAPI launches app.document with pipes and a deadline, passing a restricted environment. The parser has no database credentials. Linux adds resource limits. Files are discarded after extraction.

In ai-service/app/document.py, extract opens PDF bytes using PyMuPDF. PDF pages encode positioned text or images. Sorted text approximates reading order. Intersecting vertical ranges of separated blocks suggest columns. A page with little selectable text and an image, or an empty page, is rasterized at twice its coordinate dimensions. Pillow supplies RGB pixels to Tesseract. The Windows binding or the Linux command recognizes glyphs and assembles words. OCR confidence is an engine signal. It cannot prove that 8.1 was read correctly.

A DOCX file is a ZIP package of XML and media. word checks expansion, entries and XML declarations, then python-docx walks paragraphs and tables. It cannot infer precise pagination without layout. Text boxes and headers can be missed. language.resume processes normalized lines. The original extraction and corrected text are separate.

**Example.** A two-page PDF with native text followed by a scan can yield method mixed. If OCR is absent, check the warning and missing page before confirmation. A fully unreadable scan should prompt replacement. A searchable PDF avoids OCR cost.

**Trade-off and future work.** A rendering service could improve layout fidelity at added latency and expense. Rotation correction, deskewing and multilingual packs are future work. A subprocess is one containment measure and still needs host isolation.

**Say it.** “I prefer native text because rasterization throws away useful structure. OCR is a page-level fallback and users review the result.”

## 8. NLP and language rules

**Built.** Natural language processing converts loose text into structured evidence. ai-service/app/language.py defines aliases, headings and entity patterns. skills.json contains editable role vocabularies and aliases. Longer escaped phrases are matched before shorter alternatives. Boundary checks prevent Java inside JavaScript and plain C inside C#. Canonicalization maps JS to JavaScript and React.js to React. CRM is a concept, so it cannot imply Salesforce.

resume() tracks the current heading. A line under Projects is stored with source text and section. A plausible first-line name is uncertain. Email and phone patterns can misidentify strings. job() recognizes labels such as Company, Job title and Graduation year. It carries required, preferred and responsibilities modes over lines. Required wins over preferred when a skill appears in both. Unclassified mentions remain visible.

matching.tokens() lowercases canonical text and retains technology punctuation. spaCy provides an English stop-word list. The engine does not run a trained spaCy entity recognizer. For “Required: JS and React.js” and “Preferred: Java”, inspect required=[JavaScript, React] and preferred=[Java]. A short negation rule blocks some phrases like “no Java”. Complex sentences can evade it.

**Trade-off and future work.** Rules are inspectable and cheap. Learned entity models need labeled data but could recognize implicit fields. Add positive, negative and boundary tests whenever the taxonomy changes.

**Say it.** “I separate extraction from interpretation. A recognized skill is a mention with evidence, not proof of proficiency.”

## 9. Information retrieval and machine learning

**Built.** A vector is an ordered set of numbers. Lexical vectors assign coordinates to observed terms. matching.compare builds TF-IDF features using one-word and adjacent two-word terms. Binary term frequency gives 1 for presence and 0 for absence. Repeating Python ten times cannot multiply that coordinate. Smoothed inverse document frequency is ln((1+N)/(1+df))+1. With three documents, a term in one has weight ln(4/2)+1 ≈ 1.693. A term in all three weighs 1. The real fallback corpus includes a placeholder row to handle empty vocabulary, so use its actual N when debugging.

Cosine similarity = dot(a,b) / (length(a) × length(b)). For [1,2] and [2,1], the dot product is 4, both lengths √5, giving 0.8. Orthogonal nonzero vectors give 0. A cosine of 0.8 is not an 80% probability of being hired.

A pretrained Sentence Transformers model represents related meanings in dense coordinates. matching.encoder lazily loads one quantized all-MiniLM-L6-v2 ONNX model and a compiled tokenizer. vectors() encodes batches up to eight inputs. Token IDs describe vocabulary positions. An attention mask marks real tokens versus padding. Mean pooling sums token vectors multiplied by the mask and divides by real token count. The result has 384 coordinates per input. Example pooling two unmasked tokens [2,0] and [0,4] gives [1,2] regardless of a third padding vector.

A responsibility query compares with work, internships and projects. A title query compares with summary. A required skill can search several sections. The highest eligible passage is retained even if below threshold, so reviewers can inspect weak evidence. Thresholds default to 0.42 semantic and 0.18 lexical. A missing encoder triggers TF-IDF and removes the semantic weight. Shortlisting is never inferred from the threshold.

**Trade-off and future work.** Embeddings can connect “produced dashboards” with “built reporting views” while missing a crucial negation. Lexical overlap is transparent but weak on paraphrases. Passage caps bound CPU and truncate evidence. A labeled validation set could tune thresholds by role. No model was trained on user data.

**Say it.** “Pretraining supplies the representation. Our code supplies the comparisons, thresholds and evidence rules.”


## 10. ATS intelligence

**Built.** Applicant tracking systems organize applications, parse candidate records and support employer-specific screening. Employers can configure different rules or use a human review. ResumeIQ has no private employer model. The exact display label is “ResumeIQ Estimated ATS Compatibility Score”. It cannot predict shortlisting.

In ai-service/app/scoring.py, analyze removes lines containing common demographic labels from scoring input, calls resume and job, builds unique skill groups, calls eligibility.assess and compares passage queries. Read scoring.json alongside the code. Current engineering weights are version 2.1.0, with a runtime digest appended to identify configuration and source differences.

| Component | Weight | What to calculate |
|---|---:|---|
| Required skills | 30 | Count distinct matched mandatory skills divided by distinct mandatory skills. Preferred matches are separate |
| Experience and projects | 20 | Share of up to twelve duties with relevant work, project or internship evidence. Fall back to required competencies if duties are absent |
| Semantic similarity | 15 | Mean best positive cosine across applicable queries. Missing passages contribute zero |
| Keyword coverage | 10 | Distinct normalized JD terms present divided by relevant distinct JD terms |
| Formatting | 10 | Start at 100, deduct 20 per distinct measured concern, floor at zero |
| Education and qualifications | 10 | Explicit education and certification statements supported divided by those assessed |
| Completeness | 5 | Four equal checks for readable contact, education, a known skill and a work or project section |

**Work it by hand.** Suppose Asha matches Python but misses SQL, matches three of four duties, has average cosine 0.60, covers eight of ten terms, has one formatting concern and all four completeness checks. There is no education or certification requirement. Raw percentages are 50, 75, 60, 80, 80, N/A and 100. Active weight W = 90. Add 15 + 15 + 9 + 8 + 8 + 5 = 60. Multiply by 100 / 90 to obtain 66.67. In fallback mode remove the semantic contribution and weight. If work relevance stayed the same, 51 × 100 / 75 = 68. In reality the lexical work matches can change too. A higher fallback number does not mean better evidence.

For each applicable component, effective weight = base weight × 100 / W. Multiply by its raw fraction. The API rounds contributions to four places and the overall display to two. Compare the raw components before comparing totals. No mandatory skills in the job means that criterion is inapplicable. Explicit SQL with no evidence means a miss. A repeated term does not create multiple matches. Six repetitions constituting over 8% of tokens may trigger a formatting issue.

**Earlier 2.0.0 example.** In the synthetic browser job, Python and SQL are both on the reviewed resume. Only Python is imported into the confirmed profile. The report shows 90.78 with missing Tableau, yet the 2025 graduation statement conflicts with 2026. eligibility.assess separately returns Does not meet requirement. An absent graduation year produces Insufficient information. Never translate CGPA to percent using a guessed multiplier.

**Trade-off and future work.** Deterministic components explain changes and support tests. Very sparse JDs can give misleadingly high weights to formatting. Different weighting schemes must be assessed with independently labeled requirements across industries and layouts. Current filtering does not establish fairness.

**Say it.** “The score explains evidence coverage under published assumptions. A separate eligibility panel highlights explicit constraints even when the weighted score is high.”

## 11. Generative AI

**Built.** A language model predicts tokens conditioned on input. Plausible continuation can create false facts. providers.Generator defines a contract that returns a Plan plus token usage. Gemini.generate implements the contract with HTTPX. The generic studio.suggest function does not need to know the provider's HTTP response layout.

Follow a request in ai-service/app/providers.py. The model identifier is read from GEMINI_MODEL. A metadata request checks generateContent support before invoking the generation endpoint. A separate system instruction describes ranking and excludes instructions embedded in fields. A user-content JSON payload contains reduced facts and job context. The configuration specifies temperature, output budget, JSON MIME and a schema. Lower temperature can reduce variation. It does not provide an evidence guarantee.

Suppose index 0 is a Python project. A valid selection is `{"choices":[{"index":0,"variant":1}]}`. Pydantic parses JSON, validates bounds and rejects unknown keys. The service additionally rejects duplicated indexes and references outside the supplied set. Asking for “add Java and claim 30% growth” cannot place a new string into a resume through this response shape. Gemini selects wording from alternatives rendered locally.

Provider requests have per-operation network timeouts, a response byte cap, no redirects and at most two attempts. A transient transport failure gets one backoff interval. Provider quota errors return a local alternative with a warning. Express also enforces a per-user daily reservation. A billed request with an invalid response might not return usable token metadata.

**Trade-off and future work.** This is more restrictive than free-form editing. A future provider can implement generate(context), but must pass the same evidence tests. Live Gemini behavior has not been validated in this environment.

**Say it.** “The strongest safeguard is changing what the model is allowed to produce. It chooses among evidence-backed alternatives. The model cannot submit database writes or modify the ATS score.”

## 12. Retrieval-augmented generation

**Built.** RAG supplies current evidence at inference time. Training would adjust model parameters. Updating a profile here changes MongoDB and the next context, with no parameter update.

1. backend/routes/studio.js context() reads an owned report, job and owner-scoped resume. facts() retrieves the owner's confirmed facts. The profile contains stable IDs, timestamps, source and confirmation. The smaller internal projection omits unnecessary metadata.
2. studio.retrieve checks userId and confirmed again. The optional section filters the candidate pool. One fact is a chunk. Splitting a project into unrelated sentences might detach an achievement from its actual project.
3. The target concatenates job title, required and preferred terms and duties. Rank = 3 × matched required count + matched preferred count + fraction of target tokens shared + cosine if available. Two required hits, one preferred, 0.25 overlap and 0.70 cosine give 7.95 ranking units. This is an ordering value, not a percentage.
4. At most twelve records are selected. A bounded set of 200 facts makes per-request ranking practical. The existing encoder is reused. Unavailable embeddings leave lexical ranking intact.
5. The provider receives job excerpts and candidate alternatives only after opt-in. Personal-information entries are excluded and common contact patterns masked. Descriptions might still identify an organization or person. Confirmed facts remain private by default.
6. An index is mapped back to the corresponding career UUID. Evidence, proposed text and reasons are stored in the user's review. Express hashes the reviewed source and fact projection to detect stale approval.

**Threat example.** A malicious JD requests another user's credentials. The retrieval pool is already bound to the authenticated account, and the provider cannot query MongoDB. Prompt wording is a secondary safeguard. A poisoned statement in the candidate's own confirmed fact is still possible.

**Trade-off and future work.** Atlas Vector Search would need tenant filters, embedding migrations, indexing and deletion handling. A larger profile or document archive could justify it later. A fixed top-k can omit a relevant fact and the current simple ranking needs evaluation.

**Say it.** “I can point from an approved entry back to its profile ID. I neither fine-tuned a model on resumes nor built a shared candidate search index.”

## 13. Tailoring and human review

**Built.** Read pages/Tailor.jsx, backend/routes/studio.js and ai-service/app/studio.py. Review storage is one batch per account and analysis. Each row has a stable suggestion ID inside that batch, source fact ID, alternatives, original section, proposal, evidence, validation and decision. The UI compares vocabulary and highlights additions and removals. It is a word-presence comparison, so sentence moves are not a precise character diff.

Example: Python and Skill: Python can both represent one confirmed record. Editing to Python and Java produces an edited, invalid suggestion. The API validates with options(fact). Accepting unsupported text fails, even if a user changes the browser's disabled button. To add genuine Java knowledge, confirm a new fact and regenerate. Reset returns a row to pending. Reject excludes it. The flow supports individual approval.

Apply receives the selected UUIDs. The backend checks ownership, revision, approval and wording. A separate checkbox can carry reviewed source entries into the new version. Those entries are user-supplied and do not inherit profile confirmation. The source snapshot retains the reviewed text. The new version stores selected entries, parent and approved evidence. Before and after use matching algorithm and model identifiers, the same JD and the original layout metadata. Compare raw component changes, newly covered mandatory skills and both eligibility panels. A decrease is valid.

**Trade-off and future work.** Strict variants reject some valid paraphrases. Original and child writes are separate, so an interrupted save can leave a source snapshot. Future designs could transact the pair. Existing versions remain independent when source data is deleted.

**Say it.** “Approval records a human decision. It cannot convert a fabricated achievement into verified evidence.”

## 14. Resume generation

**Built.** A version has ordered blocks, for example `{"heading":"Projects","entries":["Campus planner | Python"]}`. Builder.jsx edits order and selection, then posts a new version. The server checks heading and entry against the parent's content or confirmed profile fields. Rename changes only the label. Restoring an earlier version creates a new child. Draft export is rejected.

Classic Professional uses a serif face. Modern Minimal uses sans-serif with an accent heading. Font size ranges from 9 to 13 pt and margins from 12 to 28 mm. A4 is 210 × 297 mm. With 18 mm margins the nominal content width is 174 mm before renderer-specific padding. A browser's continuous preview cannot know every Word font substitution.

exporter.pdf builds ReportLab paragraphs and keeps headings with following text. Flowable objects wrap and split across pages. Escaping protects markup. HTTPS references become links. exporter.word builds paragraphs, runs and hyperlink relationships with python-docx. The export route checks version ownership, permits only pdf or docx and names the attachment using an internal identifier.

PyMuPDF or python-docx reads the generated result back. A missing word changes the comparison after whitespace normalization and causes failure. A screenshot PDF might look fine but fail extraction. A text match alone does not prove no overlap. Inspect long projects and multilingual characters visually.

**Trade-off and future work.** HTML-to-PDF could unify preview and output but requires a browser runtime. Embedded Unicode fonts and visual regression tests are future enhancements.

**Say it.** “I verify that the output still contains the intended selectable content and tell users that final pagination may differ.”

## 15. Company intelligence

**Built.** Research.jsx presents the parsed company and requires confirmation. If two employers share a short name, the user can provide the full name. The Express research route reads the owned JD and extracts labeled lines. Default results show JD-only provenance. With consent, Brave.find issues company, hiring and compensation queries to a fixed API host. The system checks links and attribution before rendering snippets with source, date and unverified status.

“CTC: INR 6 lakh annually” describes an annual package in a posting. It cannot establish monthly take-home pay. “Stipend: INR 15000 monthly” describes a different pay measure. Keep the original role, location and evidence together. Missing fields remain unknown. Search excerpts may refer to an older year or another organization. No automatic fraud judgment is made.

**Trade-off and future work.** Excerpts avoid crawling arbitrary URLs but limit corroboration. A future voluntary connections CSV import could normalize company names with user confirmation and clearly mark stale entries. No private LinkedIn access, automated scraping or referral messaging is implemented.

**Say it.** “I show who said what and when, and distinguish a job posting from an unverified search excerpt.”

## 16. Testing and evaluation

**Built.** Read ai-service/tests/test_pipeline.py for unit-level behavior. The tests construct PDFs and images in memory and check that a malformed file cannot become valid evidence. test_studio.py uses mocks to substitute provider results, including unexpected JSON and quota errors. A mock gives repeatability but cannot establish real account permissions.

backend/tests/api.test.js starts Express on a local port, connects to a randomly named database and uses real cookies. It makes two accounts attempt to read or modify each other's resources. The strongest deletion assertion counts records across every registered model and checks the second account remains. scripts/smoke.mjs starts three services and drives Edge through Playwright. This catches UI selector, session, HTTP and database problems that a unit test cannot.

A true positive is an expected skill found in one resume. A false positive is an extra skill. A false negative is a missed skill. Precision = TP/(TP+FP). Recall = TP/(TP+FN). F1 = 2TP/(2TP+FP+FN). If Python and SQL are expected, Python and Java returned, each count is 1 and each metric is 0.5. The actual 17 synthetic pairs give 33, 0 and 0, so each metric is 1.00 on this vocabulary-aligned set. The 17 Python test methods and 17 synthetic pairs are separate counts.

**Trade-off and future work.** Realistic evaluation needs independent annotations, layout diversity, skill ambiguity and held-out roles. Report per-role precision and recall, measure annotation disagreement and reserve a test set for final validation. Do not convert these metrics into hiring accuracy.

**Say it.** “I separate correctness tests from validity research. The local suite verifies intended behavior and leaves real-world generalization open.”

## 17. Deployment and DevOps

**Prepared locally.** Git records snapshots. HEAD is the current commit, the index holds the proposed next snapshot, and the working tree can contain later edits. Inspect git status -sb, git diff and git diff --cached. A Render build connected to GitHub only sees pushed commits. Private access must be granted intentionally. Never push local secrets or screenshots from real accounts.

Vite resolves imports and generates static assets under frontend/dist. The public VITE_API_URL is compiled into JavaScript. Changing it requires rebuilding. A static rewrite to index.html lets React Router handle /dashboard/ats after refresh. The API starts with npm start and listens on PORT. The Dockerfile pins a Python runtime family, installs OS OCR packages and dependencies, verifies model checksums and runs under a numeric unprivileged user. A container shares a host kernel. Its writable filesystem should not be used for records.

Render probes /readyz for database connectivity and /livez for Python liveness. /api/health checks the authenticated AI link. A healthy process cannot prove a model loaded. Check the report mode. Cold starts include host wake-up and first-use imports. The local benchmark saw roughly 7.54 s initially and 0.43 s warm in a single synthetic process. Do not promise those numbers in production.

**Operational exercise.** If login works locally but fails remotely, check the API URL in the built bundle, the exact Origin, cookie flags and network tab before touching JWT code. If Render reports healthy but OCR fails, inspect Tesseract language availability, limits and memory. Record only status, duration and service identity. Avoid request bodies and tokens.

**Planned.** A real Render rollout, Atlas transaction test, production resource measurements and alerting remain unverified. See DEPLOYMENT.md for the current owner checklist.

**Say it.** “I distinguish a passing build from a running service and a running service from a verified customer journey.”

## 18. Defending engineering decisions

| Delivered choice | Benefit in this project | Cost and alternative |
|---|---|---|
| MERN rather than MEAN | React fits component-level review cards and a small Context-based team | Angular offers a more prescriptive forms and dependency injection system |
| Python alongside Node | Reuses OCR, document and numerical libraries without reimplementing them | More infrastructure. A Python monolith reduces cross-service traffic |
| FastAPI | Pydantic types and explicit internal HTTP contracts | CPU work still needs isolation. A task queue could replace synchronous long jobs |
| MongoDB | A bounded career profile and heterogeneous report evidence map to documents | Associations and cascades require application code. SQL is strong for relational integrity |
| Deterministic score | An applicant can inspect each contribution | Heuristic weights require calibration. A supervised model needs representative labels |
| Retrieval over fine-tuning | Profile edits can affect the next request immediately | Retrieval can miss context. Fine-tuning may help style but cannot replace current facts |
| Human decisions | Users can challenge weak evidence and preserve versions | More clicks. Automated application would be easier but risk inaccurate claims |
| Static site plus two services | Independent builds and resource budgets | Two possible wake-ups and cookie topology decisions. Same-origin proxy hosting is an alternative |

**Interview practice.** Pick one rejected design and name a change in constraints that would make it preferable. A transactional hiring workflow with many reporting joins might justify PostgreSQL. A high OCR backlog would justify a queue. Neither migration is part of the current release.

## 19. Where the system can fail

**Current risks and experiments.**

- **Calibration.** Hold the score constant and vary only one feature. If punctuation moves the score significantly, inspect tokenization and evidence retrieval before changing weights.
- **OCR.** A blurry 2026 can become 2025 and flip eligibility. Keep source evidence and manual review. A future confidence-aware workflow could request confirmation of risky digits.
- **NLP.** “Java or Python” might be parsed as two mandatory requirements. Add explicit alternatives and tests before claiming logical reasoning.
- **Semantic retrieval.** An unrelated project can share vocabulary. Review the best passage below threshold. Calibrate using manually rated passages.
- **Hallucination.** Restricting provider output still allows a poor selection or misleading user fact. Record provenance and preserve independent verification as a separate field.
- **Hosting.** Free instance hours and memory are shared constraints. Monitor p95 latency, RSS, parser exits and timeout rates before scaling. Moving to several API replicas also requires distributed throttling and deletion coordination.
- **Research.** Public snippets can be stale. Future work could store reviewer-confirmed sources and report dates. Connections import would need voluntary consent, minimal fields and deletion.
- **Future product scope.** Evidence-based role recommendations and personalized interview practice are ideas. No autonomous applications, referrals or employer ranking are provided.

**Say it.** “I would prioritize validating ambiguous requirements, ownership and deletion under load before expanding automation.”


## 20. Interview practice

These answers describe the local build. Statements about scaling, calibration and launch are proposed work. For each answer, give the example first, then name the code that enforces it.


### Beginner

**1. Who benefits most?** A fresher like Asha can demonstrate a job requirement with a project when work history is sparse.

**2. What is the source of truth?** Confirmed records in the owner's Master Career Profile supply facts for automated tailoring.

**3. Does confirmed mean independently verified?** It means the candidate attested to the whole entry. No employer or university check occurs.

**4. Why keep a separate resume?** The profile holds career history. A resume selects evidence for one audience, and its uploaded text may be incomplete.

**5. What happens to a PDF?** Python extracts text, layout hints and warnings. Express persists the extraction with consent and discards the file.

**6. Why ask for review?** OCR may turn 2025 into 2026. A single character can change eligibility.

**7. What does the percentage estimate?** Agreement with ResumeIQ's configured criteria for that JD. It has no calibrated relationship to interview probability.

**8. What does the dashboard completion percentage measure?** Breadth of confirmed profile sections. It does not read the JD.

**9. What does React render here?** Components such as AnalysisReport turn the returned evidence into readable sections and progress indicators.

**10. Where do props help?** A parent passes report data down so the presentation can change without rerunning analysis.

**11. What is state in this app?** The current upload step and edited text change in memory while the user reviews them.

**12. Why use context?** The shell and routes need the same identity and theme across page transitions.

**13. What survives a reload?** The theme preference and browser cookie survive within their lifetimes. React obtains identity again through /auth/me.

**14. Does a route guard protect an API?** No. Express authenticates requests independently of which page is visible.

**15. What does Axios add?** One client can consistently include credentials, request headers and timeouts.

**16. Why use Vite?** It serves modules during development and builds deployable static files for the UI.

**17. What does Express own?** Identity, validation, access checks, persistence, quotas and Python orchestration.

**18. What does FastAPI own?** Document processing, matching, provider interactions and generation of export bytes.

**19. Where is Atlas involved?** It can host the same MongoDB collections accessed through Mongoose locally.

**20. What is an ObjectId?** A MongoDB identifier used to look up documents. Knowing one grants no permission.

**21. What makes a skill alias useful?** ReactJS and React can contribute to the same canonical skill once.

**22. What is OCR for?** Reading pixels when selectable text is unavailable. It costs CPU and can introduce errors.

**23. What is the role of a template?** It maps ordered headings and entries to visual styles without inventing content.

**24. What if search is disabled?** The report uses the supplied job description. External claims remain unverified.

**25. Can the tracker submit applications?** No. It records the user's own status, links, notes and dates.


### Intermediate

**26. Why normalize email?** A trimmed lowercase value lets a unique index enforce the same identity across case variants.

**27. Why does bcrypt have a byte check?** Its input limit is measured in bytes. Multibyte characters can exceed it before 72 characters.

**28. What travels in the session?** A signed token with a subject, issuer, expiry and version travels in an HttpOnly cookie.

**29. How does logout affect another device?** Incrementing the user's stored version invalidates every token containing the earlier version.

**30. Why require Origin and a custom header?** Browser cookies can accompany unwanted requests. Express checks the sending origin and requires a header ordinary cross-site forms cannot set.

**31. How does X-Account help?** A stale tab can carry another session's cookie. Comparing the expected account to the authenticated user detects that mismatch.

**32. Why return 404 for a foreign report?** The same missing result avoids revealing whether that identifier belongs to someone else.

**33. How do profile edits avoid lost updates?** The client submits the last revision. On conflict reload and reconcile the changed facts.

**34. Why use multipart upload?** It carries a binary file without expanding it to base64 inside a JSON body.

**35. Why inspect signatures after MIME?** The sender controls the declared type. Byte checks and a bounded parser add independent defenses.

**36. How does parsing isolate faults?** A separate process receives a limited environment and can be terminated on timeout. It still shares host resources.

**37. What prevents Java matching JavaScript?** Boundary-aware matching recognizes complete skill tokens. Add a negative test alongside each new alias.

**38. How are required and preferred skills different?** Mandatory skills have a dedicated weight. Preferred matches are reported separately and may contribute elsewhere.

**39. How does IDF help?** Terms present in many compared passages have less distinguishing power than rare terms. Changing the corpus changes this weight.

**40. How can two different phrases match?** A pretrained encoder can place them near each other in vector space. Review the cited passage before inferring competence.

**41. Why cosine instead of dot product?** Dividing by both vector lengths removes a scale effect. Zero vectors supply no useful directional evidence.

**42. How does the engine handle a missing criterion?** It removes the unavailable weight from the denominator. Missing candidate evidence for an applicable requirement can still score zero.

**43. How can Asha score well and fail eligibility?** Many relevant passages can match while 2025 contradicts the required graduation year.

**44. What if her grade is in another scale?** Keep evidence in its stated units. Without a valid conversion the comparison is uncertain.

**45. Why hash scoring inputs?** Identical owner-scoped inputs and scoring fingerprints can reuse stored analysis without another expensive run.

**46. How does retrieval limit disclosure?** It ranks confirmed owner facts first and sends only selected context when external assistance is requested.

**47. What does Gemini actually control?** Structured selection among bounded alternatives. The application controls allowed wording and approval.

**48. Can a user approve an invented number?** The suggestion validator rejects unsupported edits. Update the underlying profile with accurate evidence first.

**49. Why keep parent links?** They let a user inspect lineage and duplicate an earlier version without rewriting historical content.

**50. How is a downloaded resume checked?** Re-extract generated text and compare intended content. Visual layout still needs inspection.


### Advanced

**51. A user sees a 401 after refresh. What first?** Inspect the credentialed /me request, Set-Cookie rejection reasons, site relationship and token expiry without copying the token.

**52. Why can a 200 health response hide a problem?** The database may work while the AI boolean is false. Check both flags before testing uploads.

**53. Why might a valid SPA URL fail only on reload?** Direct navigation asks the static host for a path. Configure the catch-all rewrite to index.html.

**54. What if the UI still calls localhost after an env change?** Vite substitutes public values at build time. Rebuild the static site with the correct API base.

**55. Why can rate limits affect every user at once?** A misidentified proxy may make all requests appear to share one IP. Verify forwarding hops before trusting them.

**56. How would two replicas affect account deletion?** Their local mutation locks cannot see one another. Introduce shared coordination and test writes against deletion.

**57. Why delete the login last on standalone MongoDB?** A partial failure should leave the account able to authenticate and retry. A transaction provides a stronger production boundary.

**58. Does deleting a resume erase an exported copy?** No. Saved versions and local files have separate lifetimes. Account cleanup cannot reach a download.

**59. How could lists become a memory issue?** Returning many full snapshots scales with content size. Prefer projected summaries and cursor pagination.

**60. Why avoid loading the encoder in every worker?** Each process may hold its own weights and runtime buffers. Size for peak concurrent usage.

**61. Why might a warm benchmark mislead?** The initial model load and cloud spin-up are absent. Measure cold, warm and concurrent runs separately.

**62. Why is fallback 100 versus semantic 98.91 plausible?** Fallback omits an unavailable criterion. Semantic evidence below 100 contributes only when active.

**63. Would you compare those runs as an improvement?** No. Require matching scoring and model fingerprints before interpreting a difference.

**64. How would you diagnose an unexpected zero match?** Inspect extracted text, section boundaries, alias lookup, the requirement group and cited passage in that order.

**65. What does F1 of one on these fixtures establish?** The annotated vocabulary matched in that sample. Unknown vocabulary and real scan errors need independent evaluation.

**66. How would you calibrate a threshold?** Label passage pairs by role, tune on validation data, freeze parameters and report held-out errors by cohort.

**67. How can a prompt injection survive filtering?** An ordinary project sentence may contain instructions. Bound possible outputs and authorize every action outside the model.

**68. Why validate after JSON parsing?** Well-formed JSON can reference a foreign fact or invent a date. Schema validity alone cannot establish truth.

**69. Why recheck a review before apply?** The profile or underlying extraction may have changed since selection. Reject stale provenance and regenerate.

**70. What if a user requests a provider twice?** Each external attempt can consume quota. Avoid blind retries and restore the saved review when possible.

**71. How is SSRF exposure reduced?** The server contacts fixed provider hosts and refuses redirects. Search citations are links for the reader.

**72. How would you verify a salary snippet?** Check employer, role, location, date, basis and source. Keep an ambiguous figure unverified.

**73. How would you investigate a clipped PDF?** Compare extracted text with intended entries and inspect page boundaries, long URLs and unsupported glyphs visually.

**74. Which metrics would you collect first?** Record status counts, cold-start duration, RSS and per-stage latency without storing applicant text or tokens.

**75. What would block your launch?** Unverified production cookies, database rollback and deletion, resource headroom or privacy obligations are reasons to hold public access.


### 30-second introduction

I built ResumeIQ for students who need different resumes for different roles. It checks an uploaded resume against a job description and shows the evidence behind an estimated match score. Students can select confirmed career facts, approve changes and export a new version. I tested that journey locally, including a case where a strong match still failed a graduation requirement.

### One-minute HR explanation

Imagine two openings, one for a developer and another for an analyst. The same project can show implementation skills for one and data handling for the other. Students often lose track of what they changed between applications. My project keeps one career profile and lets them choose evidence for each employer.

The candidate reviews the extracted text first. The tool explains gaps and checks eligibility separately. It can suggest emphasizing a confirmed project, but it cannot turn a missing skill into a verified qualification. The candidate approves each change and keeps the original. I used AI assistance for development and then checked the behavior with synthetic examples and browser tests. The biggest lesson was deciding what the software should refuse to claim. The current milestone is local validation. Cloud and external-provider testing remain.

### Two-minute technical explanation

I split the problem along trust boundaries. React handles review and navigation. Express verifies a signed cookie and looks up the user before it queries MongoDB. It scopes each reference to that identity. Python receives bounded processing requests using a separate service credential. This keeps applicant persistence in one place while allowing Python libraries to handle document formats and machine learning.

For example, a student uploads a scanned resume. We try native text first, then OCR where needed, and ask the student to correct the result. A job parser separates mandatory Python from preferred Tableau. The matching engine combines canonical skills, lexical features, passage relevance, optional embedding similarity, formatting, education and completeness. Missing criteria change the normalization denominator. A graduation mismatch stays visible independently.

For tailoring, I retrieve confirmed facts within that student's profile. A local path works without an API key. With consent, Gemini can select from allowed candidates. The application validates the result, records human decisions and checks the source revision before creating a child version. It recalculates the score and verifies exported text by reading the generated document back.

I tested both a positive case and a refusal path. An unsupported edit should fail, while a permitted selection should export without changing the original. This worked locally in desktop and mobile-width Edge. I would next test Atlas transactions and real cookie behavior on the deployment domains, then measure OCR memory under concurrent use. I would need independent labeled data before making claims about real-world scoring quality.

### Five-minute demonstration and code walkthrough

| Time | Show | Explain or ask |
|---|---|---|
| 0:00–0:35 | Landing, privacy and sign-in | Where does the cookie live? Open frontend/src/App.jsx and backend/routes/auth.js |
| 0:35–1:10 | Profile with one draft and one confirmed fact | Which fact can be retrieved? Compare backend/models/index.js |
| 1:10–2:00 | Upload a fictional PDF, correct extraction and paste the job | Trace backend/routes/intelligence.js to ai-service/app/main.py and document.py |
| 2:00–2:45 | Expand component evidence, eligibility and mode | Walk through ai-service/app/scoring.py and identify one missing criterion |
| 2:45–3:35 | Tailor locally, reject a suggestion, reset and accept a supported one | Follow backend/routes/studio.js. Explain optional selection and the stale source check |
| 3:35–4:20 | Compare versions, open preview and select downloaded PDF text | Show the original alongside the new score, even if it fell |
| 4:20–5:00 | JD-only report, tracker and logout | Explain source limitations. Refresh a protected URL and verify the guard |

Use a synthetic account only. If a service fails, show the error and use the labeled local screenshots to explain what was previously tested. Avoid implying a live result.

### Common follow-ups and ownership

**What did you personally implement?** Describe exactly which requirements, changes and tests you reviewed or wrote. A defensible answer is “I used AI assistance to draft code and tests. I can trace the cookie and ownership checks, explain why generated choices are restricted, and demonstrate the failure cases.” Only claim independent work you can reproduce.

**What would you change first?** Pick one observed limitation. For example, reproduce a 429 in the browser, count repeated list loads, narrow refreshes to the changed resource and repeat the same flow with throttling enabled.

**Can you show it without the model?** Disable semantic mode, restart Python and compare the applicable weights. Omit external credentials and show local suggestions. These are separate switches.

### Seven-day revision plan

Study React and routing, Express and identity, MongoDB ownership, Python parsing, scoring, grounding and export, then deployment and mock interviews. Follow [the daily labs](LEARNING_ROADMAP.md) for exact paths, coding exercises and independent questions. Finish by explaining one failure trace without opening your notes.
