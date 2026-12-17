import { useState } from "react";
import { Link } from "react-router-dom";
export function ScoreReport({ report: r, job, save, remove, retry }) {
  const [filter, set] = useState("All");
  const rows = [];
  const add = (label, status, kind, detail) => {
    if (
      label &&
      !rows.some((x) => x.label.toLowerCase() === label.toLowerCase())
    )
      rows.push({ label, status, kind, detail });
  };
  for (const group of ["required", "preferred"]) {
    const skills = r.skills[group];
    for (const label of [...skills.matched, ...skills.missing]) {
      const hit = label.split(" or ").find((x) => r.evidence[x]);
      const passage = r.passages.find(
        (p) => p.kind === "skill" && p.requirement === label && p.matched,
      );
      add(
        label,
        skills.matched.includes(label)
          ? "Matched"
          : passage
            ? "Partial"
            : "Not demonstrated",
        group === "required" ? "Required" : "Preferred",
        hit
          ? "Found " + hit
          : passage
            ? "Related experience, but the skill is not explicit."
            : "",
      );
    }
  }
  for (const duty of job.requirements.responsibilities) {
    const p = r.passages.find(
      (x) => x.kind === "work" && x.requirement === duty,
    );
    add(
      duty,
      p?.matched
        ? "Matched"
        : p?.passage && p.similarity > 0 && p.similarity >= r.threshold * 0.7
          ? "Partial"
          : "Not demonstrated",
      "Responsibility",
      p?.matched ? "Related work in " + p.section : "",
    );
  }
  for (const c of r.eligibility)
    add(
      c.requirement,
      c.status === "Meets requirement" ? "Matched" : "Not demonstrated",
      "Eligibility",
      c.status,
    );
  const filters = ["All", "Matched", "Partial", "Not demonstrated"];
  const fields = job.requirements.fields;
  const extra = ["mandatory", "preferred", "education", "experience"].flatMap(
    (key) =>
      (fields[key] || [])
        .filter((line) => !rows.some((x) => x.label === line))
        .map((line) => ({ key, line })),
  );
  const missing = [...r.skills.required.missing, ...r.skills.preferred.missing];
  return (
    <div className="grid gap-5">
      <section className="panel stack">
        <div className="row justify-between">
          <div>
            <p>{r.company}</p>
            <h2>{r.title || "Untitled job"}</h2>
            <p>
              {[
                fields.location?.[0],
                fields.arrangement?.[0],
                fields.employment?.[0],
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="text-right">
            <strong className="accent text-4xl">{Math.round(r.score)}%</strong>
            <p>ResumeIQ estimate</p>
          </div>
        </div>
        <progress
          value={r.score}
          max="100"
          aria-label="Estimated compatibility"
        />
        <small>
          This estimate is not an employer ATS score or a guarantee of
          selection.
        </small>
        {extra.length > 0 && (
          <details>
            <summary>Additional job details</summary>
            {extra.map(({ key, line }) => (
              <p key={key + line}>
                <strong className="capitalize">{key}</strong> {line}
              </p>
            ))}
          </details>
        )}
        {fields.fallback && (
          <p>Advanced job details were unavailable. We used local matching.</p>
        )}
        {r.eligibility.map((e, i) => (
          <div key={i}>
            <strong className={e.status.startsWith("Does") ? "danger" : ""}>
              Eligibility · {e.status}
            </strong>
            <p>{e.requirement}</p>
          </div>
        ))}
        <div className="row">
          <Link className="btn" to={"/dashboard/tailor?report=" + r._id}>
            Tailor my resume
          </Link>
          <button onClick={save}>
            {r.saved ? "Unsave report" : "Save report"}
          </button>
          <button onClick={retry}>Edit job</button>
        </div>
      </section>
      <section className="panel">
        <h3>Requirement match</h3>
        <div className="row my-4">
          {filters.map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              className={filter === f ? "pill accent" : "p-2"}
              onClick={() => set(f)}
            >
              {f} ({rows.filter((x) => f === "All" || x.status === f).length})
            </button>
          ))}
        </div>
        {!rows.length && (
          <p>No clear requirements found. Add more job details to compare.</p>
        )}
        {rows
          .filter((x) => filter === "All" || x.status === filter)
          .map((x) => (
            <div key={x.label} className="match-row row justify-between">
              <div className="flex-1 min-w-0">
                <small>{x.kind}</small>
                <h4>{x.label}</h4>
                {x.detail && <p>{x.detail}</p>}
              </div>
              <strong className="accent">{x.status}</strong>
            </div>
          ))}
      </section>
      <div className="grid md:grid-cols-2 gap-4">
        <section className="panel stack">
          <h3>Resume strengths</h3>
          {rows
            .filter((x) => x.status === "Matched")
            .slice(0, 5)
            .map((x) => (
              <p key={x.label}>{x.label}</p>
            ))}
          {!rows.some((x) => x.status === "Matched") && (
            <p>Add specific examples of your work.</p>
          )}
        </section>
        <section className="panel stack">
          <h3>Missing keywords</h3>
          <p>
            {missing.join(" · ") ||
              "No missing required or preferred skills identified."}
          </p>
        </section>
      </div>
      {!!r.formatting.length && (
        <section className="panel stack">
          <h3>Formatting</h3>
          {r.formatting.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </section>
      )}
      <section className="panel stack">
        <h3>Next steps</h3>
        {r.recommendations
          .filter((x) => !x.startsWith("Formatting"))
          .map((x) => (
            <p key={x}>{x}</p>
          ))}
        <button className="danger self-start" onClick={remove}>
          Delete report
        </button>
      </section>
    </div>
  );
}
