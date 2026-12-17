import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { Auth } from "../context/Providers";
import { Brand, Switch } from "../components/Common";
export function Privacy() {
  return (
    <>
      <header className="wrap bar">
        <Brand />
        <Switch />
      </header>
      <main className="wrap max-w-3xl py-8">
        <article className="panel grid gap-5">
          <h1>Privacy policy</h1>
          <p>
            ResumeIQ helps you compare your resume with a job posting. Your
            compatibility score is our estimate. Employers use different
            methods. There is no guarantee of shortlisting.
          </p>
          <h2>What we keep</h2>
          <p>
            We store your account name, email and password hash, career profile,
            uploaded filename, original and corrected extracted text, job
            postings, analysis results, saved versions, suggestions, company
            reports, applications and usage counters. We use this information to
            deliver the tools you choose. ResumeIQ does not train models on your
            documents.
          </p>
          <p>
            We process uploads in memory and discard the original file after
            extraction. OCR can make mistakes. Review the extracted text and
            avoid uploading private information about other people.
          </p>
          <h2>What leaves ResumeIQ</h2>
          <p>
            Hosting and database providers process data to run this service.
            Standard analysis and local tailoring need no external AI call. If
            you opt in, Google Gemini receives selected career and job excerpts
            that can include identifying details. Optional Brave Search receives
            company and role queries. Each provider has its own retention
            policies. Deleting your account cannot recall prior external
            requests.
          </p>
          <h2>Sessions and storage</h2>
          <p>
            An essential HttpOnly cookie holds your session for up to eight
            hours. Logging out invalidates all sessions. This browser stores
            your theme preference locally. The service uses rate limits to
            prevent abuse.
          </p>
          <h2>Retention and deletion</h2>
          <p>
            Records remain until deleted. Deleting a resume or job removes
            linked analysis reports. Separately saved versions, copied profile
            entries and application notes can survive source deletion. Delete
            those separately or delete your account in Settings to remove all
            account records from the active database. Provider backups and
            operational logs may persist under their retention schedules.
            Downloaded files remain on your device.
          </p>
          <Link className="accent" to="/dashboard/settings">
            Manage account
          </Link>
        </article>
      </main>
    </>
  );
}
export function Settings() {
  const { user, submit } = useContext(Auth);
  const [busy, wait] = useState(false),
    [error, set] = useState("");
  async function erase(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (
      !confirm(
        "Permanently delete your account and all saved data? This cannot be undone.",
      )
    )
      return;
    wait(true);
    try {
      await submit("account", data);
    } catch (err) {
      set(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="grid gap-6">
      <section className="panel grid gap-4">
        <h2>Account</h2>
        <p>{user.email}</p>
        <div className="flex items-center gap-3">
          Theme <Switch />
        </div>
        <Link to="/privacy" className="accent">
          Privacy policy
        </Link>
      </section>
      <details className="panel">
        <summary className="danger">Delete account</summary>
        <form onSubmit={erase} className="grid gap-4 mt-4">
          <p>
            Delete all profile facts, resumes, versions, reports, applications
            and usage records. Download anything you need first.
          </p>
          <label>
            Current password
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
          <label>
            Type DELETE to confirm
            <input
              required
              name="confirm"
              pattern="DELETE"
              autoComplete="off"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button
            className="btn"
            style={{ background: "#b91c1c" }}
            disabled={busy}
          >
            {busy ? "Deleting…" : "Permanently delete account"}
          </button>
        </form>
      </details>
    </div>
  );
}
