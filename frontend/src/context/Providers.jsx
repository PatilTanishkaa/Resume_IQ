import { createContext, useState, useEffect } from "react";
import { api } from "../services/api";
export const Auth = createContext(null);
export const Theme = createContext(null);
export function Providers({ children }) {
  const [dark, setDark] = useState(
    () => localStorage.getItem("theme") === "dark",
  );
  const [user, setUser] = useState();
  const [error, setError] = useState("");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener("expired", expire);
    api
      .get("/auth/me")
      .then(setUser)
      .catch((e) => {
        if (
          e.message !== "Sign in to continue." &&
          e.message !== "Session expired."
        )
          setError(e.message);
        setUser(null);
      });
    return () => window.removeEventListener("expired", expire);
  }, []);
  async function submit(path, body) {
    const result =
      path === "account"
        ? await api.delete("/auth/account", {
            headers: { "X-Account": user.id },
            data: body,
          })
        : await api.post("/auth/" + path, body);
    setUser(result);
    setError("");
  }
  return (
    <Theme.Provider value={{ dark, toggle: () => setDark(!dark) }}>
      <Auth.Provider value={{ user, submit, error }}>{children}</Auth.Provider>
    </Theme.Provider>
  );
}
