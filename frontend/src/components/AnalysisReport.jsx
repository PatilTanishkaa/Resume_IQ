import { Bookmark, RefreshCw, Trash2 } from "lucide-react";
export function List({ items, empty = "None identified" }) {
  return items?.length ? (
    <ul className="list-disc pl-5 space-y-1">
      {items.map((v, i) => (
        <li key={i}>{v}</li>
      ))}
    </ul>
  ) : (
    <p>{empty}</p>
  );
}
export function ScoreReport({ report: r, save, remove, retry }) {
  const result = r.eligibility.some(
    (e) => e.status === "Does not meet requirement",
  )
    ? "Does not meet requirement"
    : !r.eligibility.length ||
        r.eligibility.some((e) => e.status === "Insufficient information")
      ? "Insufficient information"
      : "Meets requirement";
  return (
    <div className="grid gap-5">
      <section className="panel highlight grid gap-4">
        <span className="eyebrow">
          {r.title || "Target role"} · {r.company || "Company unspecified"}
        </span>
        <div className="flex flex-wrap items-center gap-5">
          <strong className="text-4xl accent">{r.score} / 100</strong>
          <h2 className="text-xl">
            ResumeIQ Estimated ATS Compatibility Score
          </h2>
        </div>
        <p>
          Hiring systems use different methods. This estimate does not guarantee
          shortlisting.
        </p>
        <strong>{r.mode}</strong>
        {r.mode === "Lexical fallback" && (
          <p>
            Embeddings unavailable. Matching uses shared words and phrases.
            Semantic weight has been redistributed.
          </p>
        )}
        <small>
          {new Date(r.createdAt).toLocaleString()} · Algorithm {r.algorithm} ·{" "}
          {r.model}
        </small>
        <div className="flex flex-wrap gap-4">
          <button className="btn" onClick={save}>
            <Bookmark />
            {r.saved ? "Unsave report" : "Save report"}
          </button>
          <button onClick={retry} className="flex items-center gap-2">
            <RefreshCw />
            Reanalyze
          </button>
          <button className="danger flex items-center gap-2" onClick={remove}>
            <Trash2 />
            Delete report
          </button>
        </div>
        <small>
          History is automatic. Save marks this report as a favorite.
        </small>
        <a className="btn" href={"/dashboard/tailor?report=" + r._id}>
          Tailor this resume
        </a>
      </section>
      <section className="panel">
        <h3>Eligibility · {result}</h3>
        <p>
          Separate from the score. Confirm these estimates with the employer.
        </p>
        {!r.eligibility.length && (
          <p>No explicit eligibility rules recognized.</p>
        )}
        {r.eligibility.map((e, i) => (
          <div className="entry" key={i}>
            <strong>
              {e.criterion} · {e.status}
            </strong>
            <p>Job — {e.requirement}</p>
            <p>Resume — {e.evidence.join(" / ") || "No clear evidence"}</p>
          </div>
        ))}
      </section>
      <section className="panel">
        <h3>Recommended next steps</h3>
        <ol className="list-decimal pl-5 mt-3 space-y-2">
          {r.recommendations.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </section>
      <section className="panel">
        <h3>Score breakdown</h3>
        {r.components.map((c) => (
          <details className="py-3" key={c.name}>
            <summary>
              {c.name} · {c.applicable ? c.raw + "%" : "Not applicable"} ·{" "}
              {c.contribution.toFixed(2)} points
              {c.applicable && (
                <progress
                  aria-label={c.name}
                  className="block w-full mt-2"
                  max="100"
                  value={c.raw}
                />
              )}
            </summary>
            <p>
              {c.explanation} Starting weight {c.weight}% · Effective weight{" "}
              {c.effective}%
            </p>
            <strong>Evidence</strong>
            <List items={c.evidence} />
            <strong>Missing or unclear</strong>
            <List items={c.missing} />
          </details>
        ))}
      </section>
      <section className="panel">
        <h3>Skills and evidence</h3>
        {Object.entries(r.skills).map(([kind, group]) => (
          <div key={kind} className="mt-4">
            <strong className="capitalize">{kind}</strong>
            <p>Matched · {group.matched.join(", ") || "None"}</p>
            <p>Missing · {group.missing.join(", ") || "None"}</p>
          </div>
        ))}
        {Object.entries(r.evidence).map(([skill, line]) => (
          <details key={skill}>
            <summary>{skill}</summary>
            {line}
          </details>
        ))}
      </section>
      <section className="panel">
        <h3>Closest resume passages</h3>
        <p>
          Cosine threshold {r.threshold}. A close passage alone cannot establish
          a qualification.
        </p>
        {!r.passages.length && <p>No comparable passages found.</p>}
        {r.passages.map((p, i) => (
          <details key={i} className="mt-3">
            <summary>
              {p.requirement} · {p.matched ? "Related" : "Below threshold"} (
              {p.similarity})
            </summary>
            <p>
              {p.section} — {p.passage}
            </p>
          </details>
        ))}
      </section>
      <section className="panel">
        <h3>Formatting and extraction</h3>
        <List
          items={[...new Set([...r.formatting, ...r.warnings])]}
          empty="No measured concerns. Visual layout may still need review."
        />
      </section>
    </div>
  );
}
