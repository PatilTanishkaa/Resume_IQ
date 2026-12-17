import { useState } from "react";
import { Link } from "react-router-dom";
import { Difference } from "./Tailor";
const base = "/resumes/versions";
function fromProfile(profile) {
  const groups = new Map();
  for (const f of profile.facts.filter((f) => f.confirmedAt)) {
    const key =
      {
        "Personal information": "",
        "Career preferences": "Summary",
        "Leadership positions": "Leadership",
      }[f.section] ?? f.section;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(
      Object.values(f.fields)
        .map((v) => (Array.isArray(v) ? v.join(", ") : v))
        .join(" | "),
    );
  }
  return {
    title: "My resume",
    template: "Classic Professional",
    size: 11,
    margin: 18,
    blocks: [...groups].map(([heading, entries]) => ({ heading, entries })),
  };
}
function Controls({ array, index, update }) {
  function move(by) {
    const a = [...array];
    a.splice(index + by, 0, a.splice(index, 1)[0]);
    update(a);
  }
  return (
    <div className="row">
      <button aria-label="Move up" disabled={!index} onClick={() => move(-1)}>
        ↑
      </button>
      <button
        aria-label="Move down"
        disabled={index === array.length - 1}
        onClick={() => move(1)}
      >
        ↓
      </button>
      <button
        className="danger"
        onClick={() => update(array.filter((_, i) => i !== index))}
      >
        Remove
      </button>
    </div>
  );
}
function Paper({ v }) {
  return (
    <div className="sheetFrame">
      <article
        className="sheet"
        style={{
          padding: (v.margin / 210) * 100 + "%",
          fontFamily:
            v.template === "Modern Minimal" ? "Arial" : "Times New Roman",
          fontSize: v.size * 0.168 + "cqw",
        }}
      >
        {v.blocks.map((b, i) => (
          <section key={i}>
            {b.heading && (
              <strong
                style={{
                  color: v.template === "Modern Minimal" ? "#4236a4" : "black",
                }}
              >
                {b.heading}
              </strong>
            )}
            {b.entries.map((e, j) => (
              <p key={j}>{e}</p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}
export default function Builder({
  versions,
  profile,
  jobs,
  client,
  run,
  refresh,
  page,
}) {
  const initial =
    versions.find(
      (v) => v._id === new URLSearchParams(location.search).get("version"),
    ) ||
    (page === "resumes" && versions[0]);
  const [v, set] = useState(initial || fromProfile(profile)),
    [other, compare] = useState(""),
    [dirty, change] = useState(false);
  function open(row) {
    set(row);
    change(false);
  }
  function edit(values) {
    set({ ...v, ...values });
    change(true);
  }
  const visible = v.blocks.filter((b) => !b.hidden);
  function save(draft) {
    run(async () => {
      const { title, jobId, size, margin, template } = v;
      open(
        await client.post(base, {
          blocks: visible.map(({ heading, entries }) => ({ heading, entries })),
          title,
          jobId: jobId || undefined,
          size,
          margin,
          template,
          parentId: v._id,
          draft,
        }),
      );
      await refresh();
    });
  }
  function download(format) {
    run(async () => {
      const blob = await client.download(
        base + "/" + v._id + "/export?format=" + format,
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "ResumeIQ-" + v._id + "." + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  }
  const second = versions.find((r) => r._id === other);
  return (
    <div className="stack">
      <section className="panel stack">
        <label>
          Resume history
          <select
            value={v._id || ""}
            onChange={(e) =>
              open(
                versions.find((r) => r._id === e.target.value) ||
                  fromProfile(profile),
              )
            }
          >
            <option value="">New from confirmed profile</option>
            {versions.map((r) => (
              <option key={r._id} value={r._id}>
                {r.title} · {r.draft ? "Draft" : "Final"} ·{" "}
                {new Date(r.createdAt).toLocaleDateString()}
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <Link className="accent" to="/dashboard/profile">
            Edit and confirm career information
          </Link>
          <Link to="/dashboard/ats">Original uploads</Link>
        </div>
        <details>
          <summary>Add confirmed profile entries</summary>
          {fromProfile(profile).blocks.map((b) => (
            <div key={b.heading}>
              <strong>{b.heading || "Contact"}</strong>
              {b.entries.map((text, i) => (
                <button
                  key={i}
                  className="block accent p-2 text-left"
                  disabled={v.blocks.some(
                    (s) => s.heading === b.heading && s.entries.includes(text),
                  )}
                  onClick={() => {
                    const blocks = v.blocks.some((s) => s.heading === b.heading)
                      ? v.blocks.map((s) =>
                          s.heading === b.heading
                            ? { ...s, entries: [...s.entries, text] }
                            : s,
                        )
                      : [...v.blocks, { heading: b.heading, entries: [text] }];
                    edit({ blocks });
                  }}
                >
                  + {text}
                </button>
              ))}
            </div>
          ))}
        </details>
        <label>
          Resume title
          <input
            value={v.title}
            onChange={(e) => edit({ title: e.target.value })}
          />
        </label>
        <label>
          Target job
          <select
            value={v.jobId || ""}
            onChange={(e) => edit({ jobId: e.target.value })}
          >
            <option value="">General</option>
            {jobs.map((j) => (
              <option key={j._id} value={j._id}>
                {j.company} · {j.title}
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <label>
            Template
            <select
              value={v.template}
              onChange={(e) => edit({ template: e.target.value })}
            >
              <option>Classic Professional</option>
              <option>Modern Minimal</option>
            </select>
          </label>
          {["size", "margin"].map((k) => (
            <label key={k}>
              {k === "size" ? "Font size (pt)" : "Margin (mm)"}
              <input
                type="number"
                min={k === "size" ? 9 : 12}
                max={k === "size" ? 13 : 28}
                value={v[k]}
                onChange={(e) => edit({ [k]: Number(e.target.value) })}
              />
            </label>
          ))}
        </div>
        <div className="row">
          <button
            className="btn"
            disabled={!visible.length}
            onClick={() => save(false)}
          >
            {v._id && !dirty
              ? "Duplicate / restore as new"
              : "Save final version"}
          </button>
          <button disabled={!visible.length} onClick={() => save(true)}>
            Save draft
          </button>
          {v._id && (
            <>
              <button
                onClick={() =>
                  run(async () => {
                    await client.patch(base + "/" + v._id, { title: v.title });
                    await refresh();
                  })
                }
              >
                Rename saved version
              </button>
              <button
                className="danger"
                onClick={() =>
                  confirm("Delete saved version?") &&
                  run(async () => {
                    await client.remove(base + "/" + v._id);
                    open(fromProfile(profile));
                    await refresh();
                  })
                }
              >
                Delete version
              </button>
            </>
          )}
        </div>
        {v._id && !dirty && !v.draft && (
          <div className="row">
            {["pdf", "docx"].map((format) => (
              <button
                className="btn"
                key={format}
                onClick={() => download(format)}
              >
                Download {format.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        {dirty && <p>Unsaved changes. Save a new final version to download.</p>}
      </section>
      <div className="grid gap-5 xl:grid-cols-[2fr_3fr]">
        <div className="stack self-start">
          <h3>Arrange sections</h3>
          {!v.blocks.length && (
            <p>Add confirmed facts in your career profile first.</p>
          )}
          {v.blocks.map((b, i) => {
            const update = (entries) =>
              edit({
                blocks: v.blocks
                  .map((r, n) => (i === n ? { ...r, entries } : r))
                  .filter((r) => r.entries.length),
              });
            return (
              <div className="panel stack" key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={!b.hidden}
                    onChange={() =>
                      edit({
                        blocks: v.blocks.map((item, j) =>
                          i === j ? { ...item, hidden: !item.hidden } : item,
                        ),
                      })
                    }
                  />{" "}
                  Include {b.heading || "contact details"}
                </label>
                <Controls
                  array={v.blocks}
                  index={i}
                  update={(blocks) => edit({ blocks })}
                />
                {b.entries.map((entry, j) => (
                  <div key={j}>
                    <p>{entry}</p>
                    <Controls array={b.entries} index={j} update={update} />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        <div>
          <h3 className="mb-3">A4 preview</h3>
          <Paper v={{ ...v, blocks: visible }} />
          <small>
            Approximate continuous preview. Export determines final page breaks.
          </small>
        </div>
      </div>
      {!dirty && <Difference version={v} />}
      <label>
        Compare with
        <select value={other} onChange={(e) => compare(e.target.value)}>
          <option value="">Choose a previous version</option>
          {versions.map((r) => (
            <option key={r._id} value={r._id}>
              {r.title} · {new Date(r.createdAt).toLocaleDateString()}
            </option>
          ))}
        </select>
      </label>
      {second && (
        <div className="grid gap-4 md:grid-cols-2">
          <Paper v={v} />
          <Paper v={second} />
        </div>
      )}
    </div>
  );
}
