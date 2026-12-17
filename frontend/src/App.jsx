import { useContext, lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Auth } from "./context/Providers";
import { Loading } from "./components/Common";
import { Privacy, Settings } from "./pages/Privacy";
import AuthPage from "./pages/AuthPage";
import Landing from "./pages/Landing";
import Workspace from "./layouts/Workspace";
const Studio = lazy(() => import("./pages/Studio"));
const Career = lazy(() => import("./pages/Career"));
const Analyzer = lazy(() => import("./pages/Analyzer"));
export default function App() {
  const { user } = useContext(Auth);
  if (user === undefined) return <Loading />;
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route
          path="/register"
          element={<AuthPage register key="register" />}
        />
        <Route
          path="/dashboard"
          element={user ? <Workspace /> : <Navigate replace to="/login" />}
        >
          <Route index element={<Career key="home" />} />
          <Route path="profile" element={<Career key="profile" edit />} />
          <Route path="ats" element={<Analyzer key={user?.id} />} />
          {["tailor", "companies", "builder", "resumes", "applications"].map(
            (page) => (
              <Route
                key={page}
                path={page}
                element={<Studio key={page + user?.id} page={page} />}
              />
            ),
          )}
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
