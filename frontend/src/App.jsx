import { useContext } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Auth } from "./context/Providers";
import { Loading, Switch } from "./components/Common";
import AuthPage from "./pages/AuthPage";
import Landing from "./pages/Landing";
import Workspace, { pages } from "./layouts/Workspace";
import Career from "./pages/Career";
export default function App() {
  const { user } = useContext(Auth);
  if (user === undefined) return <Loading />;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/register" element={<AuthPage register key="register" />} />
      <Route
        path="/dashboard"
        element={user ? <Workspace /> : <Navigate replace to="/login" />}
      >
        <Route index element={<Career key="home" />} />
        <Route path="profile" element={<Career key="profile" edit />} />
        {pages.slice(2, 8).map(([slug, title]) => (
          <Route
            key={slug}
            path={slug}
            element={
              <div className="panel">
                <h2>{title}</h2>
                <p>Coming soon. You can prepare your career profile today.</p>
              </div>
            }
          />
        ))}
        <Route
          path="settings"
          element={
            <div className="panel">
              <h2>Account</h2>
              <p>{user?.email}</p>
              <div className="flex items-center gap-3 mt-5">
                Theme <Switch />
              </div>
            </div>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
