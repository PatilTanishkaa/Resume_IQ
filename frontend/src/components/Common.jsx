import { useContext } from "react";
import { Link } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import { Theme } from "../context/Providers";
export function Brand() {
  return (
    <Link className="brand" to="/">
      <svg width="35" height="38" viewBox="0 0 36 38" aria-hidden="true">
        <path
          fill="#4f46e5"
          d="M4 7Q4 2 9 2H21L31 12V31Q31 36 26 36H9Q4 36 4 31Z"
        />
        <path fill="#bfc4ff" d="M21 2V9Q21 12 24 12H31" />
        <path
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
          d="M11 13H16M11 19H21M11 25H16"
        />
        <path
          fill="white"
          d="M24 20Q25 25 30 26Q25 27 24 32Q23 27 18 26Q23 25 24 20"
        />
      </svg>
      <span>
        Resume<b>IQ</b>
      </span>
    </Link>
  );
}
export function Switch() {
  const { dark, toggle } = useContext(Theme);
  return (
    <button
      className="icon"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      onClick={toggle}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Loading() {
  return (
    <div role="status" className="wrap py-12 motion-safe:animate-pulse">
      Loading…
      <div className="panel mt-5 h-48" />
    </div>
  );
}
