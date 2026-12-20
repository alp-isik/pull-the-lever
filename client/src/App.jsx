import { BrowserRouter, Route, Routes } from "react-router";
import Layout from "./components/Layout.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import PlayPage from "./pages/PlayPage.jsx";
import PrivacyPage from "./pages/PrivacyPage.jsx";
import ReportPage from "./pages/ReportPage.jsx";
import SuggestPage from "./pages/SuggestPage.jsx";
import { pagePaths } from "../../shared/pagePaths.js";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path={pagePaths.home} element={<HomePage />} />
          <Route path={pagePaths.play} element={<PlayPage />} />
          <Route path={pagePaths.suggest} element={<SuggestPage />} />
          <Route path={pagePaths.report} element={<ReportPage />} />
          <Route path={pagePaths.privacy} element={<PrivacyPage />} />
          <Route path={pagePaths.admin} element={<AdminPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
