import { useContext, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { Auth } from "../context/Providers";
import { Brand, Switch } from "../components/Common";
export default function AuthPage({ register }) {
  const { user, submit, error: network } = useContext(Auth);
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (user) return <Navigate to="/dashboard" replace />;
  async function send(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (
      new TextEncoder().encode(data.password).length > 72 ||
      !/[a-z]/i.test(data.password) ||
      !/[0-9]/.test(data.password)
    )
      return setError("Use a letter and a number, up to 72 bytes.");
    if (register && !data.name.trim()) return setError("Enter your full name.");
    setBusy(true);
    try {
      await submit(register ? "register" : "login", data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header className="wrap bar">
        <Brand />
        <Switch />
      </header>
      <main className="wrap py-12">
        <form className="panel mx-auto max-w-md grid gap-5" onSubmit={send}>
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          {register && (
            <label>
              Full name
              <input required name="name" autoComplete="name" maxLength={90} />
            </label>
          )}
          <label>
            Email
            <input
              required
              type="email"
              name="email"
              maxLength={254}
              autoComplete="email"
            />
          </label>
          <div>
            <label htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password"
                className="pr-12"
                type={visible ? "text" : "password"}
                name="password"
                autoComplete={register ? "new-password" : "current-password"}
                minLength={10}
                required
              />
              <button
                aria-label={visible ? "Hide password" : "Show password"}
                className="icon absolute right-1 bottom-1"
                type="button"
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {register && (
              <small>
                At least 10 characters including a letter and number. Maximum 72
                bytes.
              </small>
            )}
          </div>
          {(error || network) && <p role="alert">{error || network}</p>}
          <button disabled={busy} className="btn">
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
            <ArrowRight />
          </button>
          <Link
            className="accent text-center"
            to={register ? "/login" : "/register"}
          >
            {register
              ? "Already registered? Sign in"
              : "New here? Create an account"}
          </Link>
          <Link className="accent text-center" to="/privacy">
            Privacy policy
          </Link>
        </form>
      </main>
    </>
  );
}
