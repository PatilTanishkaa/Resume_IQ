import { useContext, useEffect, useState } from "react";
import { UploadCloud, FileText, History } from "lucide-react";
import { api } from "../services/api";
import { Auth } from "../context/Providers";
import { ScoreReport, List } from "../components/AnalysisReport";
const steps = ["Resume", "Review", "Job description", "Analyze", "Report"];
export default function Analyzer() {
  const { user } = useContext(Auth);
  const options = { headers: { "X-Account": user.id }, timeout: 100000 };
  const [imported, markImported] = useState("");
  const [categories, setCategories] = useState([]);
  function importSkill(e) {
    e.preventDefault();
    const { skill, category } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    if (
      !confirm(
        "Confirm that you have this skill and add " +
          skill +
          " to your Master Career Profile?",
      )
    )
      return;
    run("Adding skill", async () => {
      await api.post(
        "/resumes/" + cv._id + "/import-skill",
        { skill, category, confirm: true, revision: cv.__v },
        options,
      );
      markImported(skill);
    });
  }
  const [step, go] = useState(0),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [progress, setProgress] = useState(0);
  const [file, choose] = useState(),
    [consent, agree] = useState(false);
  const [cv, setCv] = useState(),
    [text, setText] = useState(""),
    [job, setJob] = useState(),
    [jd, setJd] = useState(""),
    [report, setReport] = useState();
  const [library, setLibrary] = useState({
    resumes: [],
    jobs: [],
    reports: [],
  });
  const [offset, setOffset] = useState(0);
  async function load(start = offset) {
    const [resumes, jobs, reports] = await Promise.all(
      ["/resumes", "/jobs", "/ats/reports"].map((path) =>
        api.get(path + "?offset=" + start, options),
      ),
    );
    setLibrary({ resumes, jobs, reports });
    setOffset(start);
  }
  async function run(label, fn) {
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    run("Loading history", () => load(0));
  }, []);
  function show(row) {
    markImported("");
    setCv(row);
    setText(row.text);
    go(1);
  }
  function target(row) {
    setJob(row);
    setJd(row.text);
    go(2);
  }
  function upload() {
    run("Uploading and extracting text", async () => {
      const body = new FormData();
      body.append("file", file);
      setProgress(0);
      const row = await api.post("/resumes/upload", body, {
        ...options,
        headers: { ...options.headers, "X-Store-Text": "yes" },
        onUploadProgress: (e) =>
          setProgress(Math.round((e.progress || 0) * 100)),
      });
      show(row);
      choose(null);
      agree(false);
      await load(0);
    });
  }
  function review(confirmed) {
    run("Checking resume", async () => {
      const row = await api.patch(
        "/resumes/" + cv._id,
        { text, confirmed, revision: cv.__v },
        options,
      );
      show(row);
      if (confirmed) go(2);
    });
  }
  function parse() {
    run("Reading requirements", async () => {
      target(await api.post("/jobs/analyze", { text: jd }, options));
      await load(0);
    });
  }
  function analyze() {
    run("Matching evidence and calculating score", async () => {
      setReport(
        await api.post(
          "/ats/analyze",
          { resumeId: cv._id, jobId: job._id },
          options,
        ),
      );
      go(4);
      await load(0);
    });
  }
  function remove(path) {
    if (
      confirm(
        "Permanently delete this item? Deleting a source also removes its reports.",
      )
    )
      run("Deleting", async () => {
        await api.delete(path, options);
        setReport(null);
        setCv(null);
        setJob(null);
        setText("");
        setJd("");
        go(0);
        await load(0);
      });
  }
  function open(path, type) {
    run("Opening record", async () => {
      const row = await api.get(path, options);
      if (type === "reports") {
        setReport(row);
        go(4);
      }
      if (type === "resumes") show(row);
      if (type === "jobs") {
        target(row);
        if (!cv?.confirmed) go(0);
      }
      window.scrollTo(0, 0);
    });
  }
  function retry() {
    run("Loading inputs", async () => {
      const [doc, role] = await Promise.all([
        api.get("/resumes/" + report.resumeId, options),
        api.get("/jobs/" + report.jobId, options),
      ]);
      target(role);
      show(doc);
    });
  }
  return (
    <fieldset disabled={!!busy} className="analysis grid gap-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2>Resume match</h2>
        <button
          className="accent"
          onClick={() => {
            setJob(null);
            setJd("");
            setCv(null);
            choose(null);
            go(0);
            setError("");
          }}
        >
          Start over
        </button>
      </div>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      {error && (
        <p role="alert" className="panel">
          {error}{" "}
          <button onClick={() => run("Refreshing", () => load())}>
            Refresh history
          </button>
        </p>
      )}
      {busy && (
        <div role="status" className="panel motion-safe:animate-pulse">
          {busy}…
          {busy.startsWith("Uploading") && (
            <progress
              className="w-full"
              value={progress}
              max="100"
              aria-label="Upload progress"
            />
          )}
        </div>
      )}
      {step === 0 && (
        <section className="panel grid gap-5">
          <h3>Choose a resume</h3>
          <label
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              choose(e.dataTransfer.files[0]);
            }}
          >
            <UploadCloud />
            <strong>{file?.name || "Drop your resume here or browse"}</strong>
            <small>
              PDF, DOCX, PNG or JPEG · Default limit 5 MB and 8 pages
            </small>
            <input
              type="file"
              accept=".pdf,.docx,.png,.jpg,.jpeg"
              onChange={(e) => {
                choose(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
          {file && (
            <button className="danger" onClick={() => choose(null)}>
              Remove selected file
            </button>
          )}
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => agree(e.target.checked)}
            />
            I agree to processing and storing extracted text, job descriptions
            and reports until I delete them. Original files are discarded.
          </label>
          <button className="btn" disabled={!file || !consent} onClick={upload}>
            Upload and extract
          </button>
          <p>
            Or open a saved resume below.{" "}
            {job && "Selected job: " + (job.title || job.company)}
          </p>
        </section>
      )}
      {step === 1 && (
        <section className="panel grid gap-4">
          <h3>{cv.filename}</h3>
          <p>
            {cv.metadata.method} · {cv.metadata.pages} page(s){" "}
            {cv.metadata.confidence != null &&
              "· Mean OCR confidence " +
                cv.metadata.confidence +
                " / 100 (not accuracy)"}
          </p>
          <List
            items={cv.metadata.warnings}
            empty="Review the extraction before continuing."
          />
          <details>
            <summary>Original extraction</summary>
            <pre className="whitespace-pre-wrap">{cv.original}</pre>
          </details>
          <label>
            Resume text
            <textarea
              rows="11"
              maxLength={40000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <p>
            Use headings such as Education, Projects or Experience on their own
            lines. Changes stay separate from your Master Career Profile.
          </p>
          <button
            className="accent"
            disabled={!text.trim()}
            onClick={() => review(false)}
          >
            Save corrections and refresh extraction
          </button>
          {text === cv.text && (
            <>
              <p>
                Recognized skills · {cv.structured.skills.join(", ") || "None"}
              </p>
              {cv.structured.skills.length > 0 && (
                <details
                  onToggle={(e) => {
                    if (e.currentTarget.open && !categories.length)
                      run("Loading categories", async () =>
                        setCategories(
                          Object.values(
                            (await api.get("/profile", options)).categories,
                          ).flat(),
                        ),
                      );
                  }}
                >
                  <summary>Optional · Add a skill to my career profile</summary>
                  <form className="grid gap-3 mt-3" onSubmit={importSkill}>
                    <label>
                      Skill
                      <select name="skill" required>
                        {cv.structured.skills.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Skill category
                      <select name="category" required>
                        <option value="">Choose a category</option>
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <button className="accent">Review and add skill</button>
                    {imported && (
                      <p role="status">
                        Added {imported}. Removing the resume will keep this
                        profile entry.
                      </p>
                    )}
                  </form>
                </details>
              )}
              <details open>
                <summary>Extracted facts and source lines</summary>
                <div className="max-h-72 overflow-auto">
                  {cv.structured.facts.map((f, i) => (
                    <div key={i} className="py-2">
                      <strong>
                        {f.field} ·{" "}
                        {f.certain
                          ? "Heading or pattern match"
                          : "Check manually"}
                      </strong>
                      <p>{f.source}</p>
                    </div>
                  ))}
                </div>
              </details>
            </>
          )}
          <button
            className="btn"
            disabled={!text.trim() || text !== cv.text}
            onClick={() => review(true)}
          >
            Confirm reviewed resume
          </button>
          <button
            className="danger"
            onClick={() => remove("/resumes/" + cv._id)}
          >
            Delete resume
          </button>
        </section>
      )}
      {step === 2 && (
        <section className="panel grid gap-4">
          <label>
            Job description
            <textarea
              rows="9"
              maxLength={16000}
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              placeholder={
                "Company: Example\nJob title: Data Analyst\nRequired: SQL\nPreferred: Tableau\nResponsibilities: Build reports"
              }
            />
          </label>
          <p>
            Edit the text to correct labels or split mandatory and preferred
            requirements onto separate lines. Each new extraction saves a
            separate job.
          </p>
          <button
            className="btn"
            disabled={jd.trim().length < 10}
            onClick={parse}
          >
            Extract requirements
          </button>
          {job && jd.trim() === job.text && (
            <>
              <h3>
                {job.title || "Untitled role"} ·{" "}
                {job.company || "Unspecified company"}
              </h3>
              {[
                "required",
                "preferred",
                "unclassified",
                "tools",
                "responsibilities",
              ].map((k) => (
                <p key={k}>
                  <strong className="capitalize">{k}</strong> ·{" "}
                  {job.requirements[k].join(", ") || "None recognized"}
                </p>
              ))}
              {Object.entries(job.requirements.fields).map(([key, lines]) => (
                <div key={key}>
                  <strong>{key}</strong>
                  <List items={lines} />
                </div>
              ))}
              <details>
                <summary>Skill evidence</summary>
                {Object.entries(job.requirements.evidence).map(([s, lines]) => (
                  <p key={s}>
                    {s} — {lines.join(" / ")}
                  </p>
                ))}
              </details>
              <button className="btn" onClick={() => go(3)}>
                Confirm requirements
              </button>
            </>
          )}
          <button onClick={() => go(1)}>Back to resume</button>
        </section>
      )}
      {step === 3 && (
        <section className="panel grid gap-4">
          <h3>
            {cv.filename} → {job.title || "Reviewed job"}
          </h3>
          <p>
            Check your match and save the result in your private history. This
            estimate does not predict a hiring decision.
          </p>
          <button className="btn" onClick={analyze}>
            Run analysis
          </button>
          <button onClick={() => go(2)}>Back to requirements</button>
        </section>
      )}
      {step === 4 && (
        <ScoreReport
          report={report}
          retry={retry}
          remove={() => remove("/ats/reports/" + report._id)}
          save={() =>
            run("Saving", async () => {
              const updated = await api.patch(
                "/ats/reports/" + report._id,
                { saved: !report.saved },
                options,
              );
              setReport(updated);
              setLibrary((prev) => ({
                ...prev,
                reports: prev.reports.map((r) =>
                  r._id === report._id ? { ...r, saved: updated.saved } : r,
                ),
              }));
            })
          }
        />
      )}
      <section className="panel grid gap-4">
        <h3 className="flex gap-2">
          <History />
          Analysis history
        </h3>
        {["reports", "resumes", "jobs"].map((k) => (
          <div key={k}>
            <h3 className="capitalize">{k}</h3>
            {!library[k].length && <small>No {k} on this page.</small>}
            {library[k].map((item) => {
              const path =
                (k === "reports" ? "/ats/reports/" : "/" + k + "/") + item._id;
              return (
                <div className="entry" key={item._id}>
                  <FileText />
                  <button
                    className="accent text-left"
                    onClick={() => open(path, k)}
                  >
                    {item.saved ? "★ " : ""}
                    {item.filename ||
                      item.title ||
                      item.company ||
                      "Untitled job"}{" "}
                    {item.score != null && "· " + item.score + "/100"}
                  </button>
                  <small>{new Date(item.createdAt).toLocaleString()}</small>
                  <button
                    className="danger ml-auto"
                    onClick={() => remove(path)}
                  >
                    Delete
                  </button>
                </div>
              );
            })}
          </div>
        ))}
        <div className="flex gap-4">
          {offset > 0 && (
            <button onClick={() => run("Loading", () => load(offset - 50))}>
              Previous page
            </button>
          )}
          {Object.values(library).some((rows) => rows.length === 50) && (
            <button onClick={() => run("Loading", () => load(offset + 50))}>
              Next page
            </button>
          )}
        </div>
      </section>
    </fieldset>
  );
}
