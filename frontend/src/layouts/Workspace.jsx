import { useContext, useState } from "react";
import { NavLink, Link, Outlet, useLocation } from "react-router-dom";
import {
  House,
  BookUser,
  ScanText,
  FilePenLine,
  Building2,
  Blocks,
  Files,
  BriefcaseBusiness,
  Settings,
  Menu,
  X,
} from "lucide-react";
import { Brand, Switch } from "../components/Common";
import { Auth } from "../context/Providers";
export const pages = [
  ["", "Overview", House],
  ["profile", "Master Career Profile", BookUser],
  ["ats", "ATS Analyzer", ScanText],
  ["tailor", "AI Resume Tailor", FilePenLine],
  ["companies", "Company Intelligence", Building2],
  ["builder", "Resume Builder", Blocks],
  ["resumes", "My Resumes", Files],
  ["applications", "Application Tracker", BriefcaseBusiness],
  ["settings", "Settings", Settings],
];
export default function Workspace() {
  const { user, submit } = useContext(Auth);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const path = useLocation().pathname.split("/")[2] || "";
  return (
    <div
      className="workspace"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          e.currentTarget.querySelector("details")?.removeAttribute("open");
        }
      }}
    >
      {open && (
        <button
          aria-label="Close sidebar"
          className="fixed inset-0 bg-black/30 z-10 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside id="sidebar" className={open ? "shown" : ""}>
        <div className="bar">
          <Brand />
          <button
            className="lg:hidden"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {pages.map(([slug, title, Icon], i) => (
            <NavLink
              key={title}
              onClick={() => setOpen(false)}
              end
              to={"/dashboard" + (slug ? "/" + slug : "")}
            >
              <Icon />
              {title}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="bar top">
          <button
            className="lg:hidden"
            aria-label="Open menu"
            aria-controls="sidebar"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          <h1 className="mr-auto">{pages.find(([s]) => s === path)?.[1]}</h1>
          <Switch />
          <details className="relative">
            <summary
              aria-label="Account menu"
              className="avatar cursor-pointer"
            >
              {user.name[0].toUpperCase()}
            </summary>
            <div className="panel dropdown">
              <strong>{user.name}</strong>
              <p>{user.email}</p>
              <Link
                to="/dashboard/settings"
                onClick={(e) =>
                  (e.currentTarget.closest("details").open = false)
                }
              >
                Settings
              </Link>
              <button
                className="btn"
                onClick={() =>
                  submit("logout").catch((e) => setError(e.message))
                }
              >
                Log out
              </button>
              {error && <p role="alert">{error}</p>}
            </div>
          </details>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
