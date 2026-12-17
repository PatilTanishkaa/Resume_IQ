import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
function Change({ row, decide }) {
  const [edit, set] = useState(row.proposed);
  return (
    <article className="panel stack">
      <div className="row">
        <h3>{row.section}</h3>
        <span className="pill">{row.status}</span>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <strong>
            Current section · words absent from proposal are struck through
          </strong>
          <p className="whitespace-pre-line">
            {row.original
              ? row.original
                  .split(/(\s+)/)
                  .map((word, i) =>
                    row.proposed.split(/\s+/).includes(word) || !word.trim() ? (
                      word
                    ) : (
                      <del key={i}>{word}</del>
                    ),
                  )
              : "No section detected"}
          </p>
        </div>
        <div>
          <strong>Proposed entry</strong>
          <p>
            {row.proposed
              .split(/(\s+)/)
              .map((word, i) =>
                row.original.split(/\s+/).includes(word) || !word.trim() ? (
                  word
                ) : (
                  <ins key={i}>{word}</ins>
                ),
              )}
          </p>
        </div>
      </div>
      <p>
        {row.reason} Job evidence ·{" "}
        {row.requirements.join(", ") || "Target role"}
      </p>
      <details>
        <summary>Confirmed evidence · {row.source}</summary>
        <small>{row.factId}</small>
        {Object.entries(row.evidence).map(([k, v]) => (
          <p key={k}>
            {k} · {v}
          </p>
        ))}
      </details>
      {!row.valid && (
        <p role="alert">
          Manual verification required. Update and confirm this fact in your
          profile before regenerating.
        </p>
      )}
      <details>
        <summary>Edit wording</summary>
        <p>Only these supported variants can be approved.</p>
        {row.options.map((s, i) => (
          <button key={i} className="accent p-2" onClick={() => set(s)}>
            {i ? "Labeled" : "Compact"}
          </button>
        ))}
        <textarea
          aria-label="Edited suggestion"
          value={edit}
          onChange={(e) => set(e.target.value)}
        />
        <button onClick={() => decide("edit", edit)}>
          Validate and save edit
        </button>
      </details>
      <div className="row">
        <button
          className="btn"
          disabled={!row.valid || row.status === "approved"}
          onClick={() => decide("accept")}
        >
          Accept
        </button>
        <button onClick={() => decide("reject")}>Reject</button>
        <button onClick={() => decide("reset")}>Reset</button>
      </div>
    </article>
  );
}
export function Difference({ version: v }) {
  const { before: b, after: a } = v;
  if (!a) return null;
  return (
    <div className="panel stack">
      <h3>ResumeIQ Estimated ATS Compatibility Score</h3>
      <strong className="text-2xl accent">
        {b.score} → {a.score} / 100
      </strong>
      <p>
        Same model and source layout assumptions. Hiring systems vary.
        Shortlisting is not guaranteed.
      </p>
      {a.components.map((c, i) => (
        <div className="row justify-between" key={c.name}>
          <span>{c.name}</span>
          <strong>
            {b.components[i].raw ?? "N/A"} → {c.raw ?? "N/A"}
          </strong>
        </div>
      ))}
      <p>
        New required matches ·{" "}
        {a.skills.required.matched
          .filter((s) => b.skills.required.missing.includes(s))
          .join(", ") || "None"}
      </p>
      <p>Still missing · {a.skills.required.missing.join(", ") || "None"}</p>
      {[b, a].map((x, i) => (
        <div key={i}>
          <strong>{i ? "Updated" : "Original"} eligibility</strong>
          {x.eligibility.map((e, j) => (
            <p key={j}>
              {e.requirement} — {e.status}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}
export default function Tailor({ reports, client, profile, run }) {
  const [id, select] = useState(
      new URLSearchParams(location.search).get("report") ||
        reports[0]?._id ||
        "",
    ),
    [batch, set] = useState(),
    [external, consent] = useState(false),
    [section, target] = useState(""),
    [retain, keep] = useState(false),
    [result, show] = useState();
  const report = reports.find((r) => r._id === id);
  useEffect(() => {
    set(null);
    show(null);
    consent(false);
    keep(false);
    if (id) run(async () => set(await client.get("/tailor/suggestions/" + id)));
  }, [id]);
  const approved = batch?.rows.filter((s) => s.status === "approved") || [];
  if (!reports.length)
    return (
      <Link to="/dashboard/ats" className="btn">
        Analyze a resume first
      </Link>
    );
  return (
    <div className="stack">
      <section className="panel stack">
        <span className="eyebrow">01 · Select your target</span>
        <label>
          Analysis report
          <select value={id} onChange={(e) => select(e.target.value)}>
            {reports.map((r) => (
              <option key={r._id} value={r._id}>
                {r.company} · {r.title} · {r.score}/100 ·{" "}
                {new Date(r.createdAt).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
        <label>
          Prioritize section
          <select value={section} onChange={(e) => target(e.target.value)}>
            <option value="">All confirmed sections</option>
            {Object.keys(profile.sections).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <p>
          Local ranking uses your confirmed facts.{" "}
          <Link className="accent" to="/dashboard/profile">
            Review profile
          </Link>
        </p>
        <label>
          <input
            type="checkbox"
            checked={external}
            onChange={(e) => consent(e.target.checked)}
          />{" "}
          Send selected career excerpts and job requirements to Google Gemini
          for ranking and wording selection. Names, employers and dates may be
          present. Provider limits and charges may apply.
        </label>
        <button
          className="btn"
          onClick={() => {
            if (
              !batch ||
              confirm(
                "Replace this review and its decisions? Saved versions are preserved.",
              )
            )
              run(async () => {
                set(
                  await client.post("/tailor/suggestions", {
                    analysisId: id,
                    section,
                    external,
                    replace: !!batch,
                  }),
                );
                show(null);
                consent(false);
              });
          }}
        >
          {batch ? "Regenerate suggestions" : "Generate suggestions"}
        </button>
      </section>
      {batch && (
        <>
          <h3>02 · Review changes</h3>
          <p>
            {batch.source} · {batch.mode} · {batch.warning}
          </p>
          {batch.rows.map((row) => (
            <Change
              key={row.id + row.status + row.proposed}
              row={row}
              decide={(action, text) =>
                run(async () => {
                  set(
                    await client.patch("/tailor/suggestions/" + batch._id, {
                      suggestionId: row.id,
                      action,
                      text,
                    }),
                  );
                  show(null);
                })
              }
            />
          ))}
          <section className="panel stack">
            <h3>03 · Review your version</h3>
            <p>
              {approved.length} approved · {batch.rows.length - approved.length}{" "}
              excluded. Sections follow relevance order, with contact details
              first.
            </p>
            {approved.map((r) => (
              <p key={r.id}>
                {r.section} — {r.proposed}
              </p>
            ))}
            <label>
              <input
                type="checkbox"
                checked={retain}
                onChange={(e) => keep(e.target.checked)}
              />{" "}
              Also retain my reviewed source entries. Check for overlapping
              information in the builder.
            </label>
            <p>
              Unchecked creates a resume from approved entries only. Your source
              remains unchanged.
            </p>
            <button
              className="btn"
              disabled={!approved.length}
              onClick={() =>
                run(async () =>
                  show(
                    await client.post("/tailor/apply", {
                      analysisId: id,
                      approved: approved.map((r) => r.id),
                      retain,
                      title: (report?.title || "Tailored resume").slice(0, 180),
                    }),
                  ),
                )
              }
            >
              Create version and rescore
            </button>
          </section>
        </>
      )}
      {result && (
        <>
          <Difference version={result} />
          <Link className="btn" to={"/dashboard/resumes?version=" + result._id}>
            Preview and download
          </Link>
        </>
      )}
    </div>
  );
}
