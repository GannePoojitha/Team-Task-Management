
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { apiRequest } from "../../../services/api";
import "./TeamLeadDashboard.css";

function getList(data, key) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return [];
}

function TeamLeadDashboard() {
  const { user, logout } = useAuth();

  const [activeTab, setActiveTab] = useState("Overview");
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    in_progress: 0,
    completed: 0,
    completion_percentage: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);

  const emptyForm = {
    title: "",
    description: "",
    priority: "Medium",
    due_date: "",
    assigned_to: "",
  };

  const [form, setForm] = useState(emptyForm);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [teamData, taskData, summaryData] = await Promise.all([
        apiRequest("/api/teams"),
        apiRequest("/api/tasks"),
        apiRequest("/api/tasks/status-summary"),
      ]);

      const teamList = getList(teamData, "teams");
      const taskList = getList(taskData, "tasks");

      setTeams(teamList);
      setTasks(taskList);
      setSummary(summaryData || {});

      if (teamList.length > 0) {
        const team = teamList[0];
        setSelectedTeam(team);

        const detailData = await apiRequest(`/api/teams/${team.id}`);
        const detail = detailData.team || detailData;
        setMembers(getList(detail, "members"));
      } else {
        setSelectedTeam(null);
        setMembers([]);
      }
    } catch (err) {
      setError(err.message || "Unable to load Team Lead dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleTeamChange(teamId) {
    const team = teams.find((item) => String(item.id) === String(teamId));
    if (!team) return;

    setSelectedTeam(team);
    setError("");

    try {
      const data = await apiRequest(`/api/teams/${team.id}`);
      const detail = data.team || data;
      setMembers(getList(detail, "members"));
    } catch (err) {
      setError(err.message);
    }
  }

  function handleFormChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingTaskId(null);
  }

  async function handleTaskSubmit(event) {
    event.preventDefault();

    if (!selectedTeam) {
      setError("No team is assigned to your account.");
      return;
    }

    if (!form.title.trim() || !form.description.trim()) {
      setError("Please enter the task title and description.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      priority: form.priority,
      team_id: selectedTeam.id,
      assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
      due_date: form.due_date || null,
    };

    try {
      if (editingTaskId) {
        await apiRequest(`/api/tasks/${editingTaskId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setMessage("Task updated successfully.");
      } else {
        await apiRequest("/api/tasks", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setMessage("Task created successfully.");
      }

      resetForm();
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Unable to save task.");
    } finally {
      setSaving(false);
    }
  }

  function handleEditTask(task) {
    setEditingTaskId(task.id);
    setForm({
      title: task.title || "",
      description: task.description || "",
      priority: task.priority || "Medium",
      due_date: task.due_date
        ? String(task.due_date).slice(0, 10)
        : "",
      assigned_to: task.assigned_to ? String(task.assigned_to) : "",
    });

    setActiveTab("Task Management");
    setError("");
    setMessage("");
  }

  async function handleStatusChange(taskId, status) {
    setError("");
    setMessage("");

    const progress =
      status === "Completed" ? 100 :
      status === "Pending" ? 0 : 50;

    try {
      await apiRequest(`/api/tasks/${taskId}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          progress_percentage: progress,
        }),
      });

      setMessage("Task status updated.");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Unable to update task status.");
    }
  }

  if (loading) {
    return <div className="tl-loading">Loading Team Lead Dashboard...</div>;
  }

  return (
    <div className="tl-layout">
      <aside className="tl-sidebar">
        <div className="tl-brand">Team Task Management</div>

        <div className="tl-user">
          <strong>{user?.name || "Team Lead"}</strong>
          <span>Team Lead</span>
        </div>

        <nav className="tl-nav">
          {[
            "Overview",
            "Team Members",
            "Task Management",
            "Task Status",
            "Process Tracking",
          ].map((tab) => (
            <button
              key={tab}
              className={activeTab === tab ? "active" : ""}
              onClick={() => {
                setActiveTab(tab);
                setError("");
                setMessage("");
              }}
            >
              {tab}
            </button>
          ))}
        </nav>

        <button className="tl-logout" onClick={logout}>
          Logout
        </button>
      </aside>

      <main className="tl-main">
        <header className="tl-header">
          <div>
            <h1>{activeTab}</h1>
            <p>Welcome, {user?.name || "Team Lead"}</p>
          </div>

          {teams.length > 1 && (
            <select
              value={selectedTeam?.id || ""}
              onChange={(event) => handleTeamChange(event.target.value)}
            >
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          )}
        </header>

        {error && <div className="tl-alert tl-error">{error}</div>}
        {message && <div className="tl-alert tl-success">{message}</div>}

        {!selectedTeam ? (
          <div className="tl-panel">
            <h2>No team assigned</h2>
            <p>Please contact the Admin to get assigned to a team.</p>
          </div>
        ) : (
          <>
            {activeTab === "Overview" && (
              <>
                <section className="tl-stats">
                  <div className="tl-stat">
                    <span>Total Tasks</span>
                    <strong>{summary.total ?? tasks.length}</strong>
                  </div>
                  <div className="tl-stat">
                    <span>Pending</span>
                    <strong>{summary.pending ?? 0}</strong>
                  </div>
                  <div className="tl-stat">
                    <span>In Progress</span>
                    <strong>{summary.in_progress ?? 0}</strong>
                  </div>
                  <div className="tl-stat">
                    <span>Completed</span>
                    <strong>{summary.completed ?? 0}</strong>
                  </div>
                </section>

                <section className="tl-panel">
                  <h2>My Team</h2>
                  <p>{selectedTeam.name}</p>
                  <p>{members.length} team member(s)</p>
                </section>

                <section className="tl-panel">
                  <h2>Recent Tasks</h2>
                  <TaskTable tasks={tasks.slice(0, 5)} onEdit={handleEditTask} />
                </section>
              </>
            )}

            {activeTab === "Team Members" && (
              <section className="tl-panel">
                <h2>{selectedTeam.name} - Team Members</h2>
                {members.length === 0 ? (
                  <p>No team members found.</p>
                ) : (
                  <div className="tl-table-wrap">
                    <table className="tl-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Account Type</th>
                        </tr>
                      </thead>
                      <tbody>
                        {members.map((member) => (
                          <tr key={member.id}>
                            <td>{member.name}</td>
                            <td>{member.email}</td>
                            <td>{member.account_type || member.role || "Employee"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {activeTab === "Task Management" && (
              <>
                <section className="tl-panel">
                  <h2>{editingTaskId ? "Edit Task" : "Create New Task"}</h2>

                  <form className="tl-form" onSubmit={handleTaskSubmit}>
                    <label>
                      Task Title
                      <input
                        name="title"
                        value={form.title}
                        onChange={handleFormChange}
                        required
                      />
                    </label>

                    <label>
                      Description
                      <textarea
                        name="description"
                        value={form.description}
                        onChange={handleFormChange}
                        required
                      />
                    </label>

                    <label>
                      Assign Employee
                      <select
                        name="assigned_to"
                        value={form.assigned_to}
                        onChange={handleFormChange}
                      >
                        <option value="">Unassigned</option>
                        {members
                          .filter((member) => member.account_type === "Employee")
                          .map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.name}
                            </option>
                          ))}
                      </select>
                    </label>

                    <label>
                      Priority
                      <select
                        name="priority"
                        value={form.priority}
                        onChange={handleFormChange}
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                      </select>
                    </label>

                    <label>
                      Due Date
                      <input
                        type="date"
                        name="due_date"
                        value={form.due_date}
                        onChange={handleFormChange}
                      />
                    </label>

                    <div className="tl-form-actions">
                      <button type="submit" disabled={saving}>
                        {saving
                          ? "Saving..."
                          : editingTaskId
                            ? "Update Task"
                            : "Create Task"}
                      </button>

                      {editingTaskId && (
                        <button type="button" className="tl-secondary" onClick={resetForm}>
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </form>
                </section>

                <section className="tl-panel">
                  <h2>Tasks in My Team</h2>
                  <TaskTable tasks={tasks} onEdit={handleEditTask} />
                </section>
              </>
            )}

            {activeTab === "Task Status" && (
              <section className="tl-panel">
                <h2>Task Status Management</h2>
                <div className="tl-table-wrap">
                  <table className="tl-table">
                    <thead>
                      <tr>
                        <th>Task</th>
                        <th>Assigned To</th>
                        <th>Status</th>
                        <th>Update Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tasks.map((task) => (
                        <tr key={task.id}>
                          <td>{task.title}</td>
                          <td>{task.assigned_employee || "Unassigned"}</td>
                          <td>{task.status}</td>
                          <td>
                            <select
                              value={task.status}
                              onChange={(event) =>
                                handleStatusChange(task.id, event.target.value)
                              }
                            >
                              <option value="Pending">Pending</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === "Process Tracking" && (
              <>
                <section className="tl-panel">
                  <h2>Overall Team Progress</h2>
                  <div className="tl-progress-track">
                    <div
                      className="tl-progress-fill"
                      style={{
                        width: `${summary.completion_percentage ?? 0}%`,
                      }}
                    />
                  </div>
                  <strong>{summary.completion_percentage ?? 0}% completed</strong>
                </section>

                <section className="tl-panel">
                  <h2>Task Progress</h2>
                  {tasks.map((task) => (
                    <div className="tl-task-progress" key={task.id}>
                      <div>
                        <strong>{task.title}</strong>
                        <span>{task.progress_percentage ?? 0}%</span>
                      </div>
                      <div className="tl-progress-track">
                        <div
                          className="tl-progress-fill"
                          style={{
                            width: `${task.progress_percentage ?? 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function TaskTable({ tasks, onEdit }) {
  if (!tasks.length) {
    return <p>No tasks available.</p>;
  }

  return (
    <div className="tl-table-wrap">
      <table className="tl-table">
        <thead>
          <tr>
            <th>Task</th>
            <th>Assigned To</th>
            <th>Priority</th>
            <th>Due Date</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id}>
              <td>{task.title}</td>
              <td>{task.assigned_employee || "Unassigned"}</td>
              <td>{task.priority}</td>
              <td>{task.due_date || "Not set"}</td>
              <td>{task.status}</td>
              <td>
                <button
                  className="tl-edit-button"
                  onClick={() => onEdit(task)}
                >
                  Edit
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default TeamLeadDashboard;
