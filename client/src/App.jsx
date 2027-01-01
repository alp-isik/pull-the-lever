import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { pagePaths } from "../../shared/pagePaths.js";
import Layout from "./components/layout/Layout.jsx";
import FriendPage from "./pages/FriendPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import PlayPage from "./pages/PlayPage.jsx";
import PrivacyPage from "./pages/PrivacyPage.jsx";
import ReportPage from "./pages/ReportPage.jsx";
import SuggestPage from "./pages/SuggestPage.jsx";

// No player needs this page, so its code comes only when it opens. When it does not load,
// PageErrorBoundary says so.
const AdminPage = lazy(() => import("./pages/AdminPage.jsx"));
// The same words as the page itself while it starts, so nothing jumps.
const adminFallback = <p className="pt-6 text-muted">Checking the admin session…</p>;

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path={pagePaths.home} element={<HomePage />} />
        <Route path={pagePaths.play} element={<PlayPage />} />
        <Route path={pagePaths.friend} element={<FriendPage />} />
        <Route path={pagePaths.suggest} element={<SuggestPage />} />
        <Route path={pagePaths.report} element={<ReportPage />} />
        <Route path={pagePaths.privacy} element={<PrivacyPage />} />
        <Route
          path={pagePaths.admin}
          element={
            <Suspense fallback={adminFallback}>
              <AdminPage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
