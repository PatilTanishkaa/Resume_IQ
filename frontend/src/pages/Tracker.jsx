import { useState } from "react";
const stages = [
  "Interested",
  "Preparing",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];
const blank = {
  company: "",
  title: "",
  url: "",
  date: "",
  status: stages[0],
  notes: "",
  jobId: null,
  analysisId: null,
  versionId: null,
};
export default function Tracker({
  applications,
  versions,
  reports,
  jobs,
  run,
  client,
  refresh,
}) {
  const [form, set] = useState(blank),
    [filter, select] = useState(""),
    [search, find] = useState("");
  const path = "/applications";
  function field(k) {
    return {
      value: form[k] || "",
      onChange: (e) => set({ ...form, [k]: e.target.value }),
    };
  }
  function save(e) {
    e.preventDefault();
    run(async () => {
      const body = Object.fromEntries(
        Object.keys(blank).map((k) => [k, form[k] ?? blank[k]]),
      );
      if (form._id) await client.patch(path + "/" + form._id, body);
      else await client.post(path, body);
      set(blank);
      await refresh();
    });
  }
  const list = applications.filter(
    (a) =>
      (!filter || filter === a.status) &&
      (a.company + " " + a.title + " " + a.notes)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <div className="stack">
      <form className="panel stack" onSubmit={save}>
        <h3>{form._id ? "Edit application" : "Track an opportunity"}</h3>
        <div className="grid md:grid-cols-2 gap-4">
          {[
            ["jobId", "Job description", jobs],
            ["versionId", "Resume version", versions],
            ["analysisId", "ATS report", reports],
          ].map(([k, name, items]) => (
            <label key={k}>
              {name}
              <select
                value={form[k] || ""}
                onChange={(e) => {
                  const item = items.find((v) => v._id === e.target.value);
                  set({
                    ...form,
                    [k]: item?._id || null,
                    ...(k === "jobId" && item
                      ? {
                          company: item.company,
                          title: item.title,
                          analysisId: null,
                          versionId: null,
                        }
                      : {}),
                  });
                }}
              >
                <option value="">None</option>
                {items.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.company} · {item.title} ·{" "}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Company
            <input required {...field("company")} />
          </label>
          <label>
            Job title
            <input required {...field("title")} />
          </label>
          <label>
            Listing URL
            <input type="url" placeholder="https://" {...field("url")} />
          </label>
          <label>
            Application date
            <input type="date" {...field("date")} />
          </label>
          <label>
            Status
            <select {...field("status")}>
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Notes
          <textarea {...field("notes")} maxLength={4000} />
        </label>
        <button className="btn">
          {form._id ? "Save changes" : "Save application"}
        </button>
        {form._id && (
          <button type="button" onClick={() => set(blank)}>
            Cancel
          </button>
        )}
      </form>
      <div className="row">
        <label>
          Search
          <input
            type="search"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </label>
        <label>
          Filter
          <select value={filter} onChange={(e) => select(e.target.value)}>
            <option value="">All stages</option>
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {!list.length && <p>No matching applications yet.</p>}
      {list.map((a) => (
        <article className="panel stack" key={a._id}>
          <div className="row">
            <h3>
              {a.company} · {a.title}
            </h3>
            <span className="pill">{a.status}</span>
          </div>
          <p>
            {a.date} {a.notes}
          </p>
          <div className="row">
            {a.url && (
              <a href={a.url} rel="noreferrer" target="_blank">
                Listing
              </a>
            )}
            <button
              className="accent"
              onClick={() => {
                set(a);
                window.scrollTo(0, 0);
              }}
            >
              Edit
            </button>
            <button
              className="danger"
              onClick={() =>
                confirm("Delete this application?") &&
                run(async () => {
                  await client.remove(path + "/" + a._id);
                  set(blank);
                  await refresh();
                })
              }
            >
              Delete
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
