import { useState, useEffect, useContext } from "react";
import { Auth } from "../context/Providers";
import { api } from "../services/api";
import Builder from "./Builder";
import Research from "./Research";
import Tracker from "./Tracker";
import Tailor from "./Tailor";
const paths = {
  jobs: "/jobs",
  reports: "/ats/reports",
  versions: "/resumes/versions",
  companies: "/companies/reports",
  applications: "/applications",
  profile: "/profile",
};
const screens = {
  builder: Builder,
  resumes: Builder,
  companies: Research,
  applications: Tracker,
  tailor: Tailor,
};
export default function Studio({ page }) {
  const { user } = useContext(Auth);
  const [data, set] = useState(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const options = { headers: { "X-Account": user.id }, timeout: 100000 };
  const client = {
    get: (path) => api.get(path, options),
    post: (path, value) => api.post(path, value, options),
    patch: (path, value) => api.patch(path, value, options),
    remove: (path) => api.delete(path, options),
    download: (path) => api.get(path, { ...options, responseType: "blob" }),
  };
  async function run(fn) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  async function refresh() {
    const changed = {
      builder: "versions",
      resumes: "versions",
      companies: "companies",
      applications: "applications",
    }[page];
    if (data && changed) {
      const rows = await client.get(paths[changed]);
      set((previous) => ({ ...previous, [changed]: rows }));
      return;
    }
    const names = {
      builder: ["jobs", "versions", "profile"],
      resumes: ["jobs", "versions", "profile"],
      companies: ["jobs", "companies"],
      applications: ["jobs", "reports", "versions", "applications"],
      tailor: ["reports", "profile"],
    }[page];
    set(
      Object.fromEntries(
        await Promise.all(
          names.map(async (k) => [k, await client.get(paths[k])]),
        ),
      ),
    );
  }
  useEffect(() => {
    run(refresh);
  }, []);
  const Screen = screens[page];
  return (
    <div className="studio">
      {error && (
        <div role="alert" className="panel sticky top-0 z-10">
          {error} <button onClick={() => run(refresh)}>Refresh</button>
        </div>
      )}
      {busy && (
        <div role="status" className="toast">
          Working…
        </div>
      )}
      {data && (
        <fieldset disabled={busy}>
          <Screen {...{ ...data, client, run, refresh, page }} />
        </fieldset>
      )}
    </div>
  );
}
