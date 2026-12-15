
import { Routes, Route, Navigate } from "react-router-dom";

import Login from "../pages/Login";
import AdminLayout from "../layouts/AdminLayout";
import AdminDashboard from "../pages/admin/AdminDashboard";
import TaskStatus from "../pages/admin/TaskStatus";
import ProcessTracking from "../pages/admin/ProcessTracking";
import EmployeeDashboard from "../pages/employee/EmployeeDashboard";
import TeamLeadDashboard from "../pages/admin/teamLead/TeamLeadDashboard";

import { AuthProvider, useAuth } from "../context/AuthContext";

function getDashboardPath(user) {
  const destinations = {
    Admin: "/admin",
    "Team Lead": "/team-lead",
    Employee: "/employee",
  };

  return destinations[user?.account_type] || "/login";
}

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <p>Checking login session...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (
    allowedRoles &&
    !allowedRoles.includes(user.account_type)
  ) {
    return (
      <Navigate
        to={getDashboardPath(user)}
        replace
      />
    );
  }

  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <p>Checking login session...</p>;
  }

  return (
    <Navigate
      to={user ? getDashboardPath(user) : "/login"}
      replace
    />
  );
}

// Temporary landing page until the existing
// Team Lead and Employee dashboards are integrated.
function RoleLanding({ role }) {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
  };

  return (
    <div style={{ padding: "30px" }}>
      <h2>{role} Dashboard</h2>

      <p>
        Welcome, {user?.name}.
      </p>

      <p>
        Your {role} login is working.
        The dashboard integration is the next step.
      </p>

      <button onClick={handleLogout}>
        Logout
      </button>
    </div>
  );
}

function AppRoutesContent() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["Admin"]}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="task-status" element={<TaskStatus />} />
        <Route path="process-tracking" element={<ProcessTracking />} />
      </Route>

      <Route
        path="/team-lead"
        element={
          <ProtectedRoute allowedRoles={["Team Lead"]}>
             <TeamLeadDashboard />
          </ProtectedRoute>
        }
      />

      <Route
  path="/employee"
  element={
    <ProtectedRoute allowedRoles={["Employee"]}>
      <EmployeeDashboard />
    </ProtectedRoute>
  }
/>

      <Route path="/" element={<HomeRedirect />} />

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

function AppRoutes() {
  return (
    <AuthProvider>
      <AppRoutesContent />
    </AuthProvider>
  );
}

export default AppRoutes;
