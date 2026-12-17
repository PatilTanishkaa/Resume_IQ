import { useState } from "react";
import { Link } from "react-router-dom";
const path = "/companies/reports";
const label = {
  website: "Website",
  "about us": "About",
  overview: "Overview",
  industry: "Industry",
  products: "Products",
  services: "Services",
  headquarters: "Headquarters",
  "company size": "Company size",
  "careers page": "Careers",
  "hiring process": "Hiring",
  "professional presence": "Professional presence",
  education: "Education",
  employment: "Employment",
  location: "Job location",
  experience: "Experience",
  arrangement: "Work arrangement",
  certification: "Credentials",
  graduation: "Graduation",
  grades: "Grades",
};
export default function Research({ companies, jobs, client, run, refresh }) {
  const [job, pick] = useState(jobs[0]),
    [name, rename] = useState(job?.company || ""),
    [external, enable] = useState(false),
    [r, show] = useState(companies[0]);
  const q = r?.requirements;
  function search(j, n) {
    if (confirm("Research " + n + " for " + (j.title || "this role") + "?"))
      run(async () => {
        show(
          await client.post("/companies/research", {
            jobId: j._id,
            company: n,
            confirmed: true,
            external,
          }),
        );
        await refresh();
      });
  }
  if (!jobs.length)
    return (
      <Link className="btn" to="/dashboard/ats">
        Submit a job description first
      </Link>
    );
  return (
    <div className="stack">
      <section className="panel stack">
        <h3>Confirm the employer</h3>
        <label>
          Job posting
          <select
            value={job._id}
            onChange={(e) => {
              const j = jobs.find((v) => v._id === e.target.value);
              pick(j);
              rename(j.company || "");
            }}
          >
            {jobs.map((j) => (
              <option key={j._id} value={j._id}>
                {j.company} · {j.title || "Untitled role"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Company name
          <input
            value={name}
            onChange={(e) => rename(e.target.value)}
            placeholder="Confirm the full company name"
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={external}
            onChange={(e) => enable(e.target.checked)}
          />{" "}
          Send company and role to Brave Search for public source excerpts.
          Search limits may apply.
        </label>
        <button
          className="btn"
          disabled={name.trim().length < 2}
          onClick={() => search(job, name)}
        >
          Research company
        </button>
      </section>
      {r && (
        <>
          <section className="panel stack">
            <span className="eyebrow">{r.notice}</span>
            <h2>{r.company}</h2>
            <h3>{r.title || "Role unspecified"}</h3>
            <small>Retrieved {new Date(r.createdAt).toLocaleDateString()}</small>
            <div className="row">
              <button
                className="btn"
                onClick={() =>
                  run(async () => {
                    show(
                      await client.patch(path + "/" + r._id, {
                        saved: !r.saved,
                      }),
                    );
                    await refresh();
                  })
                }
              >
                {r.saved ? "Unsave report" : "Save report"}
              </button>
              <button
                onClick={() =>
                  search({ _id: r.jobId, title: r.title }, r.company)
                }
              >
                Refresh research
              </button>
              <button
                className="danger"
                onClick={() =>
                  confirm("Delete this report?") &&
                  run(async () => {
                    await client.remove(path + "/" + r._id);
                    show(null);
                    await refresh();
                  })
                }
              >
                Delete
              </button>
            </div>
          </section>
          <section className="panel stack">
            <h3>Role overview · submitted JD</h3>
            <p>Required · {q.required.join(", ") || "Unknown"}</p>
            <p>Preferred · {q.preferred.join(", ") || "Unknown"}</p>
            {q.responsibilities.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
            {Object.entries(label).map(([k, l]) => (
              <p key={k}>
                {l} · {q.fields[k]?.join(" / ") || "Unknown"}
              </p>
            ))}
            <h3>Compensation · submitted JD</h3>
            <p>
              {q.fields.salary?.join(" / ") ||
                "Not disclosed or not recognized"}
            </p>
            <p>
              Currency, pay type and period are as quoted. Unspecified terms
              remain unknown. CTC, base pay, stipend and take-home pay are
              different measures.
            </p>
            <p>Verified company salary and market estimates · unavailable</p>
          </section>
          <section className="panel stack">
            <h3>Public sources</h3>
            <p>
              Website, industry, products, headquarters, size, professional
              presence, careers page and hiring process remain unverified. Check
              the employer identity before relying on excerpts.
            </p>
            {r.sources.map((s, i) => (
              <article key={i} className="stack">
                <strong>
                  {s.topic} · {s.status}
                </strong>
                <p>{s.support}</p>
                <a
                  className="accent"
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {s.title}
                </a>
                <small>{s.retrieved}</small>
              </article>
            ))}
          </section>
        </>
      )}
      <section className="panel stack">
        <h3>Research history</h3>
        {companies.map((c) => (
          <button key={c._id} onClick={() => show(c)}>
            {c.saved ? "★ " : ""}
            {c.company} · {c.title} · {new Date(c.createdAt).toLocaleDateString()}
          </button>
        ))}
      </section>
    </div>
  );
}
