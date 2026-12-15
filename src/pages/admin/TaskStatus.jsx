
import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";

function TaskStatus() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTasks() {
      try {
        setLoading(true);
        setError("");

        const endpoint =
          filter === "All"
            ? "/api/tasks/status"
            : `/api/tasks/status?status=${encodeURIComponent(filter)}`;

        const data = await apiRequest(endpoint);

        if (active) {
          setTasks(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load tasks.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadTasks();

    return () => {
      active = false;
    };
  }, [filter]);

  return (
    <div>
      <div className="page-heading">
        <h1>Task Status</h1>
        <p>Monitor all tasks and their current status.</p>
      </div>

      <div className="dashboard-card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "15px",
            flexWrap: "wrap",
          }}
        >
          <h3>All Tasks</h3>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter tasks by status"
          >
            <option value="All">All Tasks</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        {error && <p className="error">{error}</p>}

        {loading ? (
          <p>Loading tasks...</p>
        ) : tasks.length === 0 ? (
          <p>No tasks found for this filter.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Task ID</th>
                  <th>Task Name</th>
                  <th>Employee</th>
                  <th>Team</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Progress</th>
                </tr>
              </thead>

              <tbody>
                {tasks.map((task) => (
                  <tr key={task.id}>
                    <td>{task.id}</td>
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
                    <td>{task.progress_percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default TaskStatus;
