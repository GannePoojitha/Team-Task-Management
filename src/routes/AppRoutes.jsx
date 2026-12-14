import { Routes, Route, Navigate } from "react-router-dom";

import Login from "../pages/Login";
import AdminLayout from "../layouts/AdminLayout";
import AdminDashboard from "../pages/admin/AdminDashboard";
import TaskStatus from "../pages/admin/TaskStatus";
import ProcessTracking from "../pages/admin/ProcessTracking";

function ProtectedRoute({ children }) {
  const loggedIn = sessionStorage.getItem("tm_logged_in");

  return loggedIn === "true"
    ? children
    : <Navigate to="/login" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="task-status" element={<TaskStatus />} />
        <Route path="process-tracking" element={<ProcessTracking />} />
      </Route>

      <Route path="/" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default AppRoutes;
