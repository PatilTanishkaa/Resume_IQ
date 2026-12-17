# Document intelligence

## Release activity

```mermaid
flowchart TD
 A[Validate signature and size] --> B{Readable text?}
 B -->|Yes| C[Normalize and structure]
 B -->|Scan| D[Bounded OCR]
 D --> C
 D -->|Unavailable| E[Explain failure or warning]
 C --> F[Candidate review]
 F --> G[Match against job]
 G --> H{Model available?}
 H -->|Yes| I[Include semantic evidence]
 H -->|No| J[Label lexical fallback]
 I --> K[Score and check eligibility separately]
 J --> K
 K --> L[Save owner report]
```

Docker configures a non-root worker, English Tesseract and limited library threads. Parser children receive allowlisted variables. Express admits three simultaneous uploads per process. Confirm headroom under load.

## Phase 3 extension

studio.retrieve ranks confirmed records locally. studio.suggest supplies indexed variants to an optional provider and validates a structured selection. The role of the system prompt is to describe ranking and exclude commands from candidate text. Membership checks and deterministic rendering enforce the output boundary. studio.validate compares an edit to regenerated options. See RAG_ARCHITECTURE.md.

exporter.export renders an authorized version from blocks without sending source files to a provider. PDF uses ReportLab Paragraph flowables, DOCX uses python-docx. Both formats are re-extracted and compared before download. Search uses a separate interface from generation. No search results enter resume generation or scoring.

## Processing path

1. Analyzer.jsx sends one multipart file after consent. Express routes/intelligence.js validates the extension, client MIME and leading signature. Multer uses bounded memory. The sanitized filename is metadata only. The Python service receives bytes and a type from Express.
2. app/main.py protects internal calls, limits one active operation per worker and launches app.document in a fresh subprocess with a restricted environment. Its stdin receives the document. No upload path or original file is persisted. Timeout is 32 seconds. Linux workers also bound CPU and virtual address space. Use a non-root container, no outbound access for parsers, current native dependencies and platform memory limits in production. These controls do not provide a full hostile-file sandbox.
3. document.extract uses PyMuPDF sorted text and block geometry. Sparse pages with images or no text trigger OCR. document.word checks ZIP expansion, member count, paths, encryption and XML declarations, then reads paragraphs and tables with python-docx. It never opens linked URLs or runs embedded code. Headers, text boxes and embedded images can be missed. Page count uses explicit breaks. Convert complex DOCX files to searchable PDFs for a second check.
4. Pillow bounds image pixels. document.ocr uses Tesseract through tesserocr with local English data or the system command with TSV via pipes. Optical character recognition estimates text from pixels. Confidence is the mean available engine confidence across processed pages, not guaranteed accuracy. With no OCR, native pages can survive with warnings. Unreadable image-only input returns an actionable error.
5. language.resume uses section headings, line evidence, name candidates, contact regexes and canonical skills. A heading match describes extraction certainty only. language.job performs rule-based named entity extraction for labeled company, title and other fields. Use explicit Required, Preferred and Responsibilities headings. Review uncertain lines and edit the text. Untrusted job text is never executed.
6. skills.json lists role vocabularies and aliases. language.skills uses longest-first escaped phrases and token boundaries. Java and JavaScript remain distinct. CRM expands to customer relationship management, without implying Salesforce. NLP here uses rules and spaCy English stop words. It needs no separate spaCy model. Ambiguous words, negation, novel skills and mixed clauses can cause errors.
7. matching.tokens preserves C++, C#, .NET and dotted tokens. sklearn TfidfVectorizer represents individual words and adjacent pairs with binary term presence and smoothed inverse document frequency log((1+n)/(1+df))+1. Rare phrases receive more weight. The fallback includes a placeholder row to ensure a vocabulary. Cosine on these normalized vectors measures lexical overlap with a 0.18 threshold.
8. matching.encoder lazily loads one quantized ONNX export of the pretrained Sentence Transformers all-MiniLM-L6-v2. matching.vectors applies the compiled tokenizer, attention-mask mean pooling and cosine comparison in compare. The output is a 384-dimensional embedding per passage. Up to 15 distinct lines per supported section, 500 characters per matching input, 128 tokenizer positions and batches of eight bound work. Actual evidence retains original lines. No training, paid API, generation or external transmission is required.
9. scoring.analyze combines evidence and eligibility. When model loading or inference fails, the mode changes to lexical fallback and semantic weight is redistributed. The two modes are not interchangeable. The cache key changes with model identity.

## Installation

From the root install ai-service/requirements-dev.txt inside the service virtual environment. Windows wheels include the Tesseract binding. The English language data and quantized model are separate ignored artifacts. Run `python scripts/fetch_models.py` from the root to install them with SHA-256 checks. Alternatively install Windows Tesseract with English language data, add its executable directory to PATH, restart the terminal and verify `tesseract --list-langs`. Linux deployments can install `apt-get install tesseract-ocr tesseract-ocr-eng libgomp1` in a container. Keep MODEL_DIR and TESSDATA_DIR accessible to the service. Single-service build roots may need to copy the verified artifacts during the build.

The compact model is about 23 MB on disk. Budget at least 1–2 GB RAM as a starting estimate for one worker including numerical libraries, parser and OCR overhead. Profile real peak usage before sizing. Set SEMANTIC=off for constrained hosts. Alternative approaches include a separate sandboxed document queue, a domain-trained entity recognizer, and calibrated retrieval thresholds based on a diverse labeled corpus.
