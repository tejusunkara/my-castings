import { Navigate, Route, Routes } from "react-router";

import { AppLayout } from "./components/layout/AppLayout";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { AdminPage } from "./pages/AdminPage";
import { CastingCallPage } from "./pages/CastingCallPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { MediaPage } from "./pages/MediaPage";
import { ProfilePage } from "./pages/ProfilePage";

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        {/* Keyed so switching tabs starts the page fresh, search box included. */}
        <Route index element={<DashboardPage key="matches" view="matches" />} />
        <Route path="applied" element={<DashboardPage key="applied" view="applied" />} />
        <Route path="casting-calls/:id" element={<CastingCallPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="media" element={<MediaPage />} />
        <Route path="admin" element={<AdminPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
