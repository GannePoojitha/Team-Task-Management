
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StatCard from "../../components/StatCard";
import { apiRequest } from "../../services/api";

const initialSummary = {
  total: 0,
  pending: 0,
  in_progress: 0,
  completed: 0,
  completion_percentage: 0,
};

const initialForm = {
  title: "",
  description: "",
  team_id: "",
  assigned_to: "",
  priority: "Medium",
  due_date: "",
};

function AdminDashboard() {
  const [summary, setSummary] = useState(initialSummary);
  const [tasks, setTasks] = useState([]);
  const [teams, setTeams] = useState([]);
  const [teamEmployees, setTeamEmployees] = useState([]);

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");

  // Load dashboard statistics, tasks and teams.
  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        const [summaryData, taskData, teamData] = await Promise.all([
          apiRequest("/api/tasks/status-summary"),
          apiRequest("/api/tasks"),
          apiRequest("/api/teams"),
        ]);

        if (active) {
          setSummary({ ...initialSummary, ...summaryData });
          setTasks(Array.isArray(taskData) ? taskData : []);
          setTeams(Array.isArray(teamData) ? teamData : []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load dashboard data.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  // Load employees belonging to the selected team.
  useEffect(() => {
    let active = true;

    async function loadTeamEmployees() {
      setTeamEmployees([]);
      setForm((previous) => ({ ...previous, assigned_to: "" }));

      if (!form.team_id) {
        setMembersLoading(false);
        return;
      }

      try {
        setMembersLoading(true);
        setFormError("");

        const team = await apiRequest(
          `/api/teams/${form.team_id}`
        );

        if (active) {
          const employees = (team.members || []).filter(
            (member) => member.account_type === "Employee"
          );

          setTeamEmployees(employees);
        }
      } catch (err) {
        if (active) {
          setFormError(err.message || "Unable to load team employees.");
        }
      } finally {
        if (active) {
          setMembersLoading(false);
        }
      }
    }

    loadTeamEmployees();

    return () => {
      active = false;
    };
  }, [form.team_id]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const refreshDashboard = async () => {
    const [summaryData, taskData] = await Promise.all([
      apiRequest("/api/tasks/status-summary"),
      apiRequest("/api/tasks"),
    ]);

    setSummary({ ...initialSummary, ...summaryData });
    setTasks(Array.isArray(taskData) ? taskData : []);
  };

  // Create a real task through Flask.
  const handleCreateTask = async (e) => {
    e.preventDefault();

    setFormError("");
    setMessage("");

    if (!form.team_id) {
      setFormError("Please select a team.");
      return;
    }

    if (
      form.assigned_to &&
      !teamEmployees.some(
        (employee) => employee.user_id === Number(form.assigned_to)
      )
    ) {
      setFormError("Select an employee from the chosen team.");
      return;
    }

    try {
      setSubmitting(true);

      const taskData = {
        title: form.title.trim(),
        description: form.description.trim(),
        team_id: Number(form.team_id),
        assigned_to: form.assigned_to
          ? Number(form.assigned_to)
          : null,
        priority: form.priority,
        due_date: form.due_date || null,
      };

      await apiRequest("/api/tasks", {
        method: "POST",
        body: JSON.stringify(taskData),
      });

      await refreshDashboard();

      setForm({
        ...initialForm,
        team_id: form.team_id,
      });

      setMessage("Task created successfully!");
    } catch (err) {
      setFormError(err.message || "Unable to create task.");
    } finally {
      setSubmitting(false);
    }
  };

  const total = summary.total || 0;

  const pendingWidth = total
    ? (summary.pending / total) * 100
    : 0;

  const workingWidth = total
    ? (summary.in_progress / total) * 100
    : 0;

  const completedWidth = total
    ? (summary.completed / total) * 100
    : 0;

  const fieldStyle = {
    width: "100%",
    padding: "10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    boxSizing: "border-box",
    fontSize: "14px",
  };

  const labelStyle = {
    display: "block",
    marginBottom: "6px",
    fontWeight: "600",
    fontSize: "14px",
  };

  return (
    <div>
      <div className="page-heading">
        <h1>Dashboard Overview</h1>
        <p>Monitor and manage all organizational tasks.</p>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="stats-container">
        <StatCard
          title="Total Tasks"
          value={loading ? "..." : summary.total}
          color="#e9e5ff"
          icon="📋"
        />

        <StatCard
          title="Pending Tasks"
          value={loading ? "..." : summary.pending}
          color="#fff0d8"
          icon="⏳"
        />

        <StatCard
          title="In Progress"
          value={loading ? "..." : summary.in_progress}
          color="#e0efff"
          icon="🔄"
        />

        <StatCard
          title="Completed"
          value={loading ? "..." : summary.completed}
          color="#ddf7e9"
          icon="✓"
        />
      </div>

      <div className="dashboard-sections">
        <div className="dashboard-card">
          <h3>Task Status</h3>

          <div className="task-status-list">
            <p>Pending <span>{summary.pending}</span></p>
            <div className="progress-bar">
              <div
                className="pending-progress"
                style={{ width: `${pendingWidth}%` }}
              />
            </div>

            <p>In Progress <span>{summary.in_progress}</span></p>
            <div className="progress-bar">
              <div
                className="working-progress"
                style={{ width: `${workingWidth}%` }}
              />
            </div>

            <p>Completed <span>{summary.completed}</span></p>
            <div className="progress-bar">
              <div
                className="completed-progress"
                style={{ width: `${completedWidth}%` }}
              />
            </div>
          </div>

          <Link to="/admin/task-status">View Task Status →</Link>
        </div>

        <div className="dashboard-card">
          <h3>Process Tracking</h3>

          <h1 className="completion-number">
            {summary.completion_percentage}%
          </h1>

          <p>Overall task completion</p>

          <div className="progress-bar">
            <div
              className="completed-progress"
              style={{
                width: `${summary.completion_percentage}%`,
              }}
            />
          </div>

          <Link to="/admin/process-tracking">
            View Process Tracking →
          </Link>
        </div>
      </div>

      {/* CREATE TASK FORM */}
      <div className="dashboard-card" style={{ marginTop: "25px" }}>
        <h3>Create New Task</h3>

        <p>Create and assign tasks to employees in your teams.</p>

        {formError && (
          <p className="error" role="alert">{formError}</p>
        )}

        {message && (
          <p style={{ color: "green", fontWeight: "600" }}>
            {message}
          </p>
        )}

        <form onSubmit={handleCreateTask}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "18px",
              marginTop: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Task Title *</label>
              <input
                style={fieldStyle}
                type="text"
                name="title"
                placeholder="Enter task title"
                value={form.title}
                onChange={handleChange}
                maxLength={150}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>Team *</label>
              <select
                style={fieldStyle}
                name="team_id"
                value={form.team_id}
                onChange={handleChange}
                required
              >
                <option value="">Select team</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>Assign Employee</label>
              <select
                style={fieldStyle}
                name="assigned_to"
                value={form.assigned_to}
                onChange={handleChange}
                disabled={!form.team_id || membersLoading}
              >
                <option value="">Unassigned</option>

                {teamEmployees.map((employee) => (
                  <option
                    key={employee.user_id}
                    value={employee.user_id}
                  >
                    {employee.name} ({employee.email})
                  </option>
                ))}
              </select>

              {membersLoading && (
                <small>Loading team employees...</small>
              )}
            </div>

            <div>
              <label style={labelStyle}>Priority *</label>
              <select
                style={fieldStyle}
                name="priority"
                value={form.priority}
                onChange={handleChange}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>Due Date</label>
              <input
                style={fieldStyle}
                type="date"
                name="due_date"
                value={form.due_date}
                onChange={handleChange}
                min={new Date().toLocaleDateString("en-CA")}
              />
            </div>
          </div>

          <div style={{ marginTop: "18px" }}>
            <label style={labelStyle}>Description</label>
            <textarea
              style={{
                ...fieldStyle,
                minHeight: "90px",
                resize: "vertical",
              }}
              name="description"
              placeholder="Describe the task..."
              value={form.description}
              onChange={handleChange}
            />
          </div>

          <button
            type="submit"
            disabled={submitting || loading}
            style={{
              marginTop: "20px",
              padding: "12px 24px",
              background: "#2563eb",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "600",
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? "Creating Task..." : "+ Create Task"}
          </button>
        </form>
      </div>

      {/* RECENT TASKS */}
      <div className="dashboard-card recent-tasks" style={{ marginTop: "25px" }}>
        <h3>Recent Tasks</h3>

        {loading ? (
          <p>Loading tasks...</p>
        ) : tasks.length === 0 ? (
          <p>No tasks have been created yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Task Name</th>
                  <th>Employee</th>
                  <th>Team</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {tasks.slice(0, 5).map((task) => (
                  <tr key={task.id}>
                    <td>{task.title}</td>
                    <td>{task.assigned_employee || "Unassigned"}</td>
                    <td>{task.team_name || "—"}</td>
                    <td>{task.priority}</td>
                    <td>{task.due_date || "Not set"}</td>
                    <td>
                      <span
                        className={`status ${task.status
                          .toLowerCase()
                          .replace(" ", "-")}`}
                      >
                        {task.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Link to="/admin/task-status">View All Tasks →</Link>
      </div>
    </div>
  );
}

export default AdminDashboard;
