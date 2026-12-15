
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../services/api";
import "./EmployeeDashboard.css";

function EmployeeDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activePage, setActivePage] = useState("Dashboard");
  const [search, setSearch] = useState("");
  const [tasks, setTasks] = useState([]);
  const [progressDrafts, setProgressDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingTask, setSavingTask] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load only tasks assigned to the logged-in employee.
  async function loadTasks() {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("/api/tasks");

      setTasks(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load your tasks.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  const totalTasks = tasks.length;
  const completed = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const inProgress = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const pending = tasks.filter(
    (task) => task.status === "Pending"
  ).length;

  const filteredTasks = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return tasks.filter((task) =>
      task.title.toLowerCase().includes(searchText)
    );
  }, [tasks, search]);

  const statusClass = (status) =>
    status.toLowerCase().replace(" ", "-");

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  // Update status through the Flask API.
  const updateStatus = async (task, newStatus) => {
    let progress = task.progress_percentage;

    if (newStatus === "Completed") {
      progress = 100;
    } else if (newStatus === "Pending") {
      progress = 0;
    } else if (newStatus === "In Progress") {
      progress = Math.min(99, Math.max(1, progress || 10));
    }

    await saveTaskProgress(task.id, newStatus, progress);
  };

  // Save progress and corresponding status in MySQL.
  const saveTaskProgress = async (taskId, status, progress) => {
    try {
      setSavingTask(taskId);
      setError("");
      setMessage("");

      const result = await apiRequest(
        `/api/tasks/${taskId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            progress_percentage: progress,
          }),
        }
      );

      setTasks((previous) =>
        previous.map((task) =>
          task.id === taskId
            ? {
                ...task,
                status: result.status,
                progress_percentage: result.progress_percentage,
              }
            : task
        )
      );

      setProgressDrafts((previous) => ({
        ...previous,
        [taskId]: result.progress_percentage,
      }));

      setMessage("Task progress updated successfully!");
    } catch (err) {
      setError(err.message || "Unable to update task.");
    } finally {
      setSavingTask(null);
    }
  };

  const handleProgressSave = (task) => {
    const value = Number(
      progressDrafts[task.id] ?? task.progress_percentage
    );

    if (!Number.isInteger(value) || value < 0 || value > 100) {
      setError("Progress must be a whole number from 0 to 100.");
      return;
    }

    const status =
      value === 100
        ? "Completed"
        : value === 0
          ? "Pending"
          : "In Progress";

    saveTaskProgress(task.id, status, value);
  };

  const today = new Date().toLocaleDateString("en-CA");

  const isOverdue = (task) =>
    task.due_date &&
    task.due_date < today &&
    task.status !== "Completed";

  return (
    <div className="employee-app">
      <aside className="employee-sidebar">
        <div className="employee-brand">
          <div className="employee-brand-icon">T</div>
          <div>
            <h2>TeamFlow</h2>
            <span>Management System</span>
          </div>
        </div>

        <p className="employee-menu-heading">WORKSPACE</p>

        <nav className="employee-navigation">
          <button
            className={
              activePage === "Dashboard"
                ? "employee-nav-link active"
                : "employee-nav-link"
            }
            onClick={() => setActivePage("Dashboard")}
          >
            <span>▦</span> Dashboard
          </button>

          <button
            className={
              activePage === "My Tasks"
                ? "employee-nav-link active"
                : "employee-nav-link"
            }
            onClick={() => setActivePage("My Tasks")}
          >
            <span>▤</span> My Tasks
          </button>

          <button
            className={
              activePage === "Task Status"
                ? "employee-nav-link active"
                : "employee-nav-link"
            }
            onClick={() => setActivePage("Task Status")}
          >
            <span>◷</span> Task Status
          </button>
        </nav>

        <div className="employee-sidebar-bottom">
          <div className="employee-mini">
            <div className="employee-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "E"}
            </div>
            <div>
              <strong>{user?.name || "Employee"}</strong>
              <small>{user?.role || "Team Member"}</small>
            </div>
          </div>

          <button className="employee-logout" onClick={handleLogout}>
            ↪ Logout
          </button>
        </div>
      </aside>

      <main className="employee-main-content">
        <header className="employee-topbar">
          <div>
            <h3>Employee Workspace</h3>
            <p>Manage your work and track your progress.</p>
          </div>

          <div className="employee-topbar-right">
            <span className="employee-role-badge">Employee</span>
            <div className="employee-avatar top-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "E"}
            </div>
          </div>
        </header>

        <section className="employee-page-content">
          {error && (
            <div className="employee-alert error" role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className="employee-alert success" role="status">
              {message}
            </div>
          )}

          {activePage === "Dashboard" && (
            <>
              <div className="employee-welcome">
                <div>
                  <p className="employee-eyebrow">EMPLOYEE PORTAL</p>
                  <h1>Welcome back, {user?.name || "Employee"}!</h1>
                  <p>
                    Here's an overview of your assigned tasks and activities.
                  </p>
                </div>
                <div className="employee-welcome-icon">📋</div>
              </div>

              <h2 className="employee-section-title">Task Overview</h2>

              <div className="employee-stats-grid">
                <StatCard title="Total Tasks" count={totalTasks} icon="▤" color="blue" />
                <StatCard title="Pending Tasks" count={pending} icon="◷" color="orange" />
                <StatCard title="In Progress" count={inProgress} icon="↗" color="purple" />
                <StatCard title="Completed" count={completed} icon="✓" color="green" />
              </div>

              <div className="employee-content-card">
                <div className="employee-card-heading">
                  <div>
                    <h2>Recent Tasks</h2>
                    <p>Your latest assigned tasks.</p>
                  </div>

                  <button
                    className="employee-view-button"
                    onClick={() => setActivePage("My Tasks")}
                  >
                    View All →
                  </button>
                </div>

                {loading ? (
                  <p>Loading your tasks...</p>
                ) : (
                  <TaskTable tasks={tasks.slice(0, 4)} statusClass={statusClass} />
                )}
              </div>

              <div className="employee-bottom-note">
                💡 Keep your task status updated to help your Team Lead
                track project progress.
              </div>
            </>
          )}

          {activePage === "My Tasks" && (
            <>
              <div className="employee-page-heading">
                <h1>My Tasks</h1>
                <p>View all tasks assigned to you by your Team Lead.</p>
              </div>

              <div className="employee-content-card">
                <div className="employee-card-heading">
                  <div>
                    <h2>Assigned Tasks</h2>
                    <p>{tasks.length} tasks assigned to you.</p>
                  </div>

                  <input
                    className="employee-search-input"
                    placeholder="Search tasks..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                {loading ? (
                  <p>Loading your tasks...</p>
                ) : (
                  <TaskTable
                    tasks={filteredTasks}
                    statusClass={statusClass}
                  />
                )}
              </div>
            </>
          )}

          {activePage === "Task Status" && (
            <>
              <div className="employee-page-heading">
                <h1>Task Status</h1>
                <p>Monitor your work and update task progress.</p>
              </div>

              <div className="employee-status-summary">
                <StatusBox title="Pending" count={pending} />
                <StatusBox title="In Progress" count={inProgress} />
                <StatusBox title="Completed" count={completed} />
              </div>

              <div className="employee-content-card">
                <div className="employee-card-heading">
                  <div>
                    <h2>Update Your Tasks</h2>
                    <p>Change status and update completion percentage.</p>
                  </div>

                  <input
                    className="employee-search-input"
                    placeholder="Search tasks..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                {loading ? (
                  <p>Loading your tasks...</p>
                ) : filteredTasks.length === 0 ? (
                  <p className="employee-empty-state">
                    No assigned tasks found.
                  </p>
                ) : (
                  filteredTasks.map((task) => {
                    const progress =
                      progressDrafts[task.id] ??
                      task.progress_percentage;

                    return (
                      <div className="employee-task-progress-card" key={task.id}>
                        <div className="employee-task-progress-top">
                          <div>
                            <h3>{task.title}</h3>
                            <p>{task.description}</p>
                            <small>
                              Team: {task.team_name || "Not specified"}
                            </small>
                          </div>

                          <span
                            className={`employee-status-badge ${statusClass(task.status)}`}
                          >
                            {task.status}
                          </span>
                        </div>

                        <div className="employee-task-meta">
                          <span>Priority: <strong>{task.priority}</strong></span>
                          <span>Due: {task.due_date || "Not set"}</span>
                          {isOverdue(task) && (
                            <strong className="employee-overdue">Overdue</strong>
                          )}
                        </div>

                        <div className="employee-progress-label">
                          <span>Task Progress</span>
                          <strong>{task.progress_percentage}%</strong>
                        </div>

                        <div className="employee-progress-track">
                          <div
                            className="employee-progress-fill"
                            style={{
                              width: `${task.progress_percentage}%`,
                            }}
                          />
                        </div>

                        <div className="employee-update-controls">
                          <label>
                            Update Status
                            <select
                              value={task.status}
                              disabled={savingTask === task.id}
                              onChange={(e) =>
                                updateStatus(task, e.target.value)
                              }
                            >
                              <option value="Pending">Pending</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                            </select>
                          </label>

                          <label>
                            Progress (%)
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="1"
                              value={progress}
                              disabled={savingTask === task.id}
                              onChange={(e) =>
                                setProgressDrafts((previous) => ({
                                  ...previous,
                                  [task.id]: e.target.value,
                                }))
                              }
                            />
                          </label>

                          <button
                            className="employee-save-button"
                            disabled={savingTask === task.id}
                            onClick={() => handleProgressSave(task)}
                          >
                            {savingTask === task.id
                              ? "Saving..."
                              : "Save Progress"}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}

                <button
                  className="employee-refresh-button"
                  onClick={loadTasks}
                  disabled={loading}
                >
                  Refresh Tasks
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

function StatCard({ title, count, icon, color }) {
  return (
    <div className="employee-stat-card">
      <div>
        <p>{title}</p>
        <h2>{String(count).padStart(2, "0")}</h2>
      </div>
      <div className={`employee-stat-icon ${color}`}>
        {icon}
      </div>
    </div>
  );
}

function StatusBox({ title, count }) {
  return (
    <div className="employee-status-box">
      <span>{title}</span>
      <strong>{count}</strong>
    </div>
  );
}

function TaskTable({ tasks, statusClass }) {
  if (!tasks.length) {
    return (
      <p className="employee-empty-state">
        No tasks assigned to you yet.
      </p>
    );
  }

  return (
    <div className="employee-table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Task Name</th>
            <th>Team</th>
            <th>Priority</th>
            <th>Due Date</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {tasks.map((task) => (
            <tr key={task.id}>
              <td>
                <strong>{task.title}</strong>
                <small className="employee-task-description">
                  {task.description}
                </small>
              </td>
              <td>{task.team_name || "—"}</td>
              <td>
                <span className={`employee-priority ${task.priority.toLowerCase()}`}>
                  {task.priority}
                </span>
              </td>
              <td>{task.due_date || "Not set"}</td>
              <td>
                <span className={`employee-status-badge ${statusClass(task.status)}`}>
                  {task.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default EmployeeDashboard;
