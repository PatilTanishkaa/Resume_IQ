import { useContext, useEffect, useState } from "react";
import { UploadCloud, FileText, History } from "lucide-react";
import { api } from "../services/api";
import { Auth } from "../context/Providers";
import { ScoreReport } from "../components/AnalysisReport";
const steps = [
  "Upload resume",
  "Job description",
  "Match report",
  "Tailor resume",
];
export default function Analyzer() {
  const { user } = useContext(Auth);
  const options = { headers: { "X-Account": user.id }, timeout: 100000 };
  const [skillData, setSkills] = useState(),
    [added, mark] = useState("");
  const [title, setTitle] = useState("");
  const [external, consent] = useState(false);
  const [step, go] = useState(0),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [progress, setProgress] = useState(0);
  const [file, choose] = useState();
  const [cv, setCv] = useState(),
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
    setCv(row);
    mark("");
    setSkills(null);

    go(1);
  }
  function target(row) {
    setJob(row);
    setTitle("");
    setJd(row.text);
    go(1);
  }
  function upload(file) {
    if (!file || busy) return;
    choose(file);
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

      await load(0);
    });
  }
  function analyze() {
    run("Comparing your resume", async () => {
      const role =
        job?.text === jd.trim()
          ? job
          : await api.post(
              "/jobs/analyze",
              {
                text: title.trim()
                  ? "Job title: " + title.trim() + "\n" + jd
                  : jd,
                external,
              },
              options,
            );
      target(role);
      consent(false);
      const row = await api.post(
        "/ats/analyze",
        { resumeId: cv._id, jobId: role._id },
        options,
      );
      setReport(row);
      go(2);
      await load(0);
      window.scrollTo(0, 0);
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
        setJob(await api.get("/jobs/" + row.jobId, options));
        go(2);
      }
      if (type === "resumes") show(row);
      if (type === "jobs") {
        target(row);
        if (!cv) go(0);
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
      <div className="row justify-between">
        <h2>Resume match</h2>
        <button
          className="accent"
          onClick={() => {
            go(0);
            setTitle("");
            choose(null);
            setCv(null);
            setJob(null);
            setJd("");
            consent(false);
            setError("");
          }}
        >
          Start over
        </button>
      </div>
      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {steps.map((s, i) => (
          <li
            className={i === step ? "accent font-semibold" : "text-sm"}
            key={s}
            aria-current={i === step ? "step" : undefined}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      {busy && <p role="status">{busy}…</p>}
      {error && (
        <p role="alert" className="danger">
          {error}{" "}
          {file && <button onClick={() => upload(file)}>Retry upload</button>}
        </p>
      )}
      {step === 0 && (
        <section className="panel stack">
          <label
            className="grid gap-3 text-center justify-items-center rounded-2xl border border-dashed p-8 cursor-pointer"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files[0]);
            }}
          >
            <UploadCloud className="accent" size={34} />
            <strong>Drop a resume or choose a file</strong>
            <small>
              PDF, DOCX, PNG or JPEG. Choosing a file saves its text in your
              private history. The original file is discarded.
            </small>
            <input
              type="file"
              className="max-w-full"
              accept=".pdf,.docx,.png,.jpg,.jpeg"
              onChange={(e) => {
                upload(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
          {file && busy && (
            <progress max="100" value={progress} aria-label="Upload progress" />
          )}
          {!!library.resumes.length && (
            <label>
              Use a saved resume
              <select
                value=""
                onChange={(e) => open("/resumes/" + e.target.value, "resumes")}
              >
                <option disabled value="">
                  Choose resume
                </option>
                {library.resumes.map((r) => (
                  <option value={r._id} key={r._id}>
                    {r.filename}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
      )}
      {step === 1 && cv && (
        <section className="panel stack">
          <div className="row justify-between">
            <strong>{cv.filename}</strong>
            <button onClick={() => go(0)}>Replace resume</button>
          </div>
          {cv.metadata.ocr && (
            <small>
              Scanned text may contain errors. Use a text PDF if matches look
              wrong.
            </small>
          )}
          <label>
            Job description
            <textarea
              rows={10}
              maxLength={16000}
              value={jd}
              placeholder="Paste the complete job posting"
              onChange={(e) => {
                setJob(null);
                setJd(e.target.value);
              }}
            />
          </label>
          <label>
            Job title (optional)
            <input
              placeholder="Untitled job"
              value={title}
              onChange={(e) => {
                setJob(null);
                setTitle(e.target.value);
              }}
              maxLength={90}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={external}
              onChange={(e) => {
                setJob(null);
                consent(e.target.checked);
              }}
            />{" "}
            Send this job posting to Google Gemini for additional job details
          </label>
          {!!cv.structured.skills.length && (
            <details>
              <summary>Add a skill to my profile</summary>
              {!skillData ? (
                <button
                  className="accent"
                  onClick={() =>
                    run("Loading skills", async () =>
                      setSkills(
                        (await api.get("/profile", options)).categories,
                      ),
                    )
                  }
                >
                  Choose a skill
                </button>
              ) : (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const { skill, category } = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    if (
                      confirm(
                        "Confirm that you have this skill and add " +
                          skill +
                          " to your profile?",
                      )
                    )
                      run("Saving skill", async () => {
                        await api.post(
                          "/resumes/" + cv._id + "/import-skill",
                          { skill, category, confirm: true, revision: cv.__v },
                          options,
                        );
                        mark(skill);
                      });
                  }}
                >
                  <label>
                    Skill
                    <select name="skill">
                      {cv.structured.skills.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Category
                    <select name="category" required defaultValue="">
                      <option value="" disabled>
                        Choose a category
                      </option>
                      {Object.values(skillData)
                        .flat()
                        .map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                    </select>
                  </label>
                  <button>Confirm and add</button>
                  {added && <p role="status">Added {added}</p>}
                </form>
              )}
            </details>
          )}
          <button
            className="btn"
            disabled={jd.trim().length < 10}
            onClick={analyze}
          >
            View match report
          </button>
        </section>
      )}
      {step === 2 && job && (
        <ScoreReport
          key={report._id}
          job={job}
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
                    {[
                      item.title,
                      item.company,
                      item.filename ||
                        library.resumes.find((x) => x._id === item.resumeId)
                          ?.filename,
                      item.score != null ? Math.round(item.score) + "/100" : "",
                    ]
                      .filter(Boolean)
                      .join(" / ") || "Untitled job"}
                  </button>
                  <small>{new Date(item.createdAt).toLocaleDateString()}</small>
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
