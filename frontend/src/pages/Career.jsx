import { choices, Suggest, multi } from "../components/Suggest";
import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Plus,
  BookUser,
  ScanText,
  Files,
  BriefcaseBusiness,
  CheckCircle2,
} from "lucide-react";
import { api } from "../services/api";
import { Auth } from "../context/Providers";
import { Loading } from "../components/Common";
function Progress({ value }) {
  return (
    <div className="panel">
      <div className="flex justify-between">
        <h3>Profile completion</h3>
        <strong className="accent">{value}%</strong>
      </div>
      <progress
        aria-label="Profile completion"
        className="w-full my-3"
        max="100"
        value={value}
      />
    </div>
  );
}
function Overview({ value, name }) {
  const [apps, setApps] = useState();
  useEffect(() => {
    api
      .get("/applications")
      .then(setApps)
      .catch(() => setApps(null));
  }, []);
  return (
    <div className="grid gap-6">
      <h2>Welcome, {name.split(" ")[0]}</h2>
      <Progress value={value} />
      <div className="grid md:grid-cols-2 gap-5">
        <Link className="panel highlight" to="/dashboard/profile">
          <BookUser />
          <h3 className="my-3">Master Career Profile</h3>
          <span className="accent flex items-center gap-2">
            Manage career facts <ArrowRight />
          </span>
        </Link>
        <Link className="panel" to="/dashboard/ats">
          <ScanText />
          <h3 className="my-3">Analyze a resume</h3>
          <p>Compare a resume with a job description</p>
        </Link>
      </div>
      <div className="grid md:grid-cols-3 gap-5">
        {[
          [Files, "Recent resumes"],
          [ScanText, "Analysis reports"],
          [BriefcaseBusiness, "Applications"],
        ].map(([Icon, title]) => (
          <div className="panel" key={title}>
            <Icon />
            <h3 className="my-3">{title}</h3>
            {title === "Applications" ? (
              <Link to="/dashboard/applications">
                {apps
                  ? apps.length +
                    " tracked · " +
                    apps.filter((a) => a.status === "Interview").length +
                    " interviewing"
                  : "Open tracker"}
              </Link>
            ) : (
              <Link className="accent" to="/dashboard/ats">
                Open history
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
function Entry({ record, data, onSave, cancel, busy, error }) {
  const { section, fields } = record;
  const [confirmed, setConfirmed] = useState(!!record.confirmedAt);
  const [issue, setIssue] = useState("");
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const values = Object.fromEntries(
      [...new FormData(e.currentTarget)]
        .map(([k, v]) => [k, v.trim()])
        .filter(([, v]) => v),
    );
    for (const name of multi) {
      const list = form
        .getAll(name)
        .map((v) => v.trim())
        .filter(Boolean);
      if (list.length) values[name] = list;
    }
    if (
      ["Technical skills", "Professional skills", "Languages"].includes(
        section,
      ) &&
      data.facts.some(
        (f) =>
          f.id !== record.id &&
          f.section === section &&
          String(f.fields[data.sections[section][0]]).toLowerCase() ===
            values[data.sections[section][0]]?.toLowerCase(),
      )
    )
      return setIssue("This entry already exists.");
    if (
      values["Start date"] &&
      values["End date"] &&
      values["Start date"] > values["End date"]
    )
      return setIssue("End date must follow the start date.");
    setIssue("");
    onSave({ ...record, fields: values, confirmed });
  }
  return (
    <form className="panel grid gap-5" onSubmit={submit}>
      <h2>{section}</h2>
      <p>Required fields have an asterisk. Add only facts you can support.</p>
      <fieldset
        disabled={busy}
        className="grid sm:grid-cols-2 gap-4"
        onChange={() => setConfirmed(false)}
      >
        {data.sections[section].map((name, i) => {
          const props = {
            name,
            required:
              !i || ["Email", "Institution", "Role", "Category"].includes(name),
            defaultValue: fields[name] || "",
            maxLength: 2000,
          };
          if (choices[name])
            return (
              <Suggest
                key={name}
                {...props}
                onEdit={() => setConfirmed(false)}
              />
            );
          const long = /summary|Description|Responsibilities|achievements/.test(
            name,
          );
          const type = name.endsWith(" URL")
            ? "url"
            : name.endsWith(" date")
              ? "date"
              : name === "Email"
                ? "email"
                : name === "Phone"
                  ? "tel"
                  : "text";
          return (
            <label key={name} className={long ? "sm:col-span-2" : ""}>
              {name}
              {props.required ? " *" : ""}
              {name === "Category" ? (
                <select {...props}>
                  <option value="">Choose a category</option>
                  {data.categories[section].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              ) : long ? (
                <textarea rows="3" {...props} />
              ) : (
                <input
                  {...props}
                  type={type}
                  placeholder={type === "url" ? "https://…" : undefined}
                />
              )}
            </label>
          );
        })}
      </fieldset>
      <label className="flex gap-3 items-center">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={busy}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        This is accurate
      </label>
      {(issue || error) && <p role="alert">{issue || error}</p>}
      <div className="flex gap-5">
        <button className="btn" disabled={busy}>
          {busy ? "Saving…" : "Save entry"}
        </button>
        <button type="button" disabled={busy} onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
export default function Career({ edit }) {
  const { user } = useContext(Auth);
  const [data, setData] = useState();
  const [error, setError] = useState("");
  const [record, setRecord] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const headers = { "X-Account": user.id };
  useEffect(() => {
    api
      .get("/profile", { headers: { "X-Account": user.id } })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [user.id]);
  if (!data)
    return error ? (
      <p role="alert">
        {error} <button onClick={() => location.reload()}>Retry</button>
      </p>
    ) : (
      <Loading />
    );
  if (!edit) return <Overview value={data.completion} name={user.name} />;
  const { facts, revision } = data;
  function open(item) {
    setRecord(item);
    setError("");
    setNotice("");
    window.scrollTo(0, 0);
  }
  async function save(entries) {
    setBusy(true);
    setError("");
    try {
      const updated = entries
        ? await api.put(
            "/profile",
            {
              revision,
              facts: entries.map(
                ({ id, fields, section, confirmedAt, confirmed }) => ({
                  id,
                  fields,
                  section,
                  confirmed: confirmed ?? !!confirmedAt,
                }),
              ),
            },
            { headers },
          )
        : await api.delete("/profile", { headers, data: { revision } });
      setData(updated);
      setRecord(null);
      setNotice(entries ? "Profile saved" : "Profile deleted");
      setTimeout(() => setNotice(""), 3200);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (record)
    return (
      <Entry
        record={record}
        data={data}
        busy={busy}
        error={error}
        cancel={() => open(null)}
        onSave={(entry) =>
          save([...facts.filter((f) => f.id !== entry.id), entry])
        }
      />
    );
  return (
    <div className="grid gap-4">
      <Progress value={data.completion} />

      {error && (
        <p className="sticky top-2 panel" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 />
          {notice}
        </div>
      )}
      {Object.entries(data.sections).map(([section, names]) => {
        const rows = facts.filter((f) => f.section === section);
        return (
          <section className="panel" key={section}>
            <div className="flex items-center justify-between gap-3">
              <h3>{section}</h3>
              {(!rows.length || !data.single.includes(section)) && (
                <button
                  className="accent flex items-center gap-1"
                  aria-label={"Add " + section}
                  disabled={busy}
                  onClick={() =>
                    open({
                      id: crypto.randomUUID(),
                      section,
                      fields:
                        section === "Personal information"
                          ? { "Full name": user.name, Email: user.email }
                          : {},
                    })
                  }
                >
                  <Plus />
                  Add
                </button>
              )}
            </div>
            {!rows.length && <small>No entries yet</small>}
            {rows.map((f) => (
              <div key={f.id} className="entry">
                <strong>{[f.fields[names[0]]].flat().join(", ")}</strong>
                {!f.confirmedAt && <small>Draft</small>}
                <div className="flex gap-4">
                  <button
                    disabled={busy}
                    className="accent"
                    onClick={() => open(f)}
                  >
                    Edit
                  </button>
                  <button
                    disabled={busy}
                    className="danger"
                    onClick={() =>
                      confirm("Remove this entry?") &&
                      save(facts.filter((r) => r.id !== f.id))
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </section>
        );
      })}
      {revision && (
        <button
          disabled={busy}
          className="danger p-4"
          onClick={() =>
            confirm(
              "Permanently delete all profile entries? Your account will remain.",
            ) && save(null)
          }
        >
          Delete profile
        </button>
      )}
    </div>
  );
}
