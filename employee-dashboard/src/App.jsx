
import React, { useState } from "react";
import "./Employee.css";

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [search, setSearch] = useState("");

  const [tasks, setTasks] = useState([
    {
      id: 1,
      name: "Employee Dashboard UI",
      description: "Develop the employee dashboard interface.",
      priority: "High",
      dueDate: "2026-12-16",
      status: "In Progress",
      progress: 60
    },
    {
      id: 2,
      name: "Login Page Development",
      description: "Create the login page design.",
      priority: "Medium",
      dueDate: "2026-12-18",
      status: "Pending",
      progress: 0
    },
    {
      id: 3,
      name: "Database Testing",
      description: "Test the application database.",
      priority: "High",
      dueDate: "2026-12-12",
      status: "Completed",
      progress: 100
    },
    {
      id: 4,
      name: "API Integration",
      description: "Connect frontend pages with APIs.",
      priority: "Medium",
      dueDate: "2026-12-20",
      status: "In Progress",
      progress: 40
    },
    {
      id: 5,
      name: "Documentation",
      description: "Prepare project documentation.",
      priority: "Low",
      dueDate: "2026-12-22",
      status: "Pending",
      progress: 0
    }
  ]);

  const totalTasks = tasks.length;
  const completed = tasks.filter(t => t.status === "Completed").length;
  const inProgress = tasks.filter(t => t.status === "In Progress").length;
  const pending = tasks.filter(t => t.status === "Pending").length;

  const updateStatus = (id, newStatus) => {
    setTasks(previous =>
      previous.map(task =>
        task.id === id
          ? {
              ...task,
              status: newStatus,
              progress:
                newStatus === "Completed" ? 100 :
                newStatus === "Pending" ? 0 :
                newStatus === "In Progress" ? Math.max(task.progress, 10) :
                task.progress
            }
          : task
      )
    );
  };

  const updateProgress = (id, value) => {
    setTasks(previous =>
      previous.map(task =>
        task.id === id
          ? {
              ...task,
              progress: Number(value),
              status: Number(value) === 100 ? "Completed" :
                Number(value) === 0 ? "Pending" : "In Progress"
            }
          : task
      )
    );
  };

  const filteredTasks = tasks.filter(task =>
    task.name.toLowerCase().includes(search.toLowerCase())
  );

  const visibleTasks =
    activePage === "Task Status"
      ? filteredTasks
      : activePage === "My Tasks"
        ? filteredTasks
        : [];

  const statusClass = status =>
    status.toLowerCase().replace(" ", "-");

  return (
    <div className="app-container">

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">T</div>
          <div>
            <h2>TeamFlow</h2>
            <span>Management System</span>
          </div>
        </div>

        <p className="menu-heading">WORKSPACE</p>

        <nav className="navigation">
          <button
            className={activePage === "Dashboard" ? "nav-link active" : "nav-link"}
            onClick={() => setActivePage("Dashboard")}
          >
            <span>▦</span> Dashboard
          </button>

          <button
            className={activePage === "My Tasks" ? "nav-link active" : "nav-link"}
            onClick={() => setActivePage("My Tasks")}
          >
            <span>▤</span> My Tasks
          </button>

          <button
            className={activePage === "Task Status" ? "nav-link active" : "nav-link"}
            onClick={() => setActivePage("Task Status")}
          >
            <span>◷</span> Task Status
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="employee-mini">
            <div className="avatar">E</div>
            <div>
              <strong>Employee</strong>
              <small>Team Member</small>
            </div>
          </div>

          <button className="logout" onClick={() => {
            if (window.confirm("Do you want to log out?")) {
              setActivePage("Dashboard");
              alert("Demo logout completed.");
            }
          }}>
            ↪ Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">

        <header className="topbar">
          <div>
            <h3>Employee Workspace</h3>
            <p>Manage your work and track your progress</p>
          </div>

          <div className="topbar-right">
            <span className="role-badge">Employee</span>
            <div className="avatar top-avatar">E</div>
          </div>
        </header>

        <section className="page-content">

          {activePage === "Dashboard" && (
            <>
              <div className="welcome-section">
                <div>
                  <p className="eyebrow">EMPLOYEE PORTAL</p>
                  <h1>Welcome back, Employee! 👋</h1>
                  <p>Here's an overview of your tasks and activities.</p>
                </div>
                <div className="welcome-icon">📋</div>
              </div>

              <h2 className="section-title">Task Overview</h2>

              <div className="stats-grid">
                <StatCard title="Total Tasks" count={totalTasks} icon="▤" color="blue" />
                <StatCard title="Pending Tasks" count={pending} icon="◷" color="orange" />
                <StatCard title="In Progress" count={inProgress} icon="↗" color="purple" />
                <StatCard title="Completed" count={completed} icon="✓" color="green" />
              </div>

              <div className="content-card">
                <div className="card-heading">
                  <div>
                    <h2>Recent Tasks</h2>
                    <p>Check your latest assigned tasks.</p>
                  </div>
                  <button className="view-button" onClick={() => setActivePage("My Tasks")}>
                    View All →
                  </button>
                </div>

                <TaskTable
                  tasks={tasks.slice(0, 4)}
                  showStatus={true}
                />
              </div>

              <div className="bottom-note">
                <span>💡</span>
                Keep your task status updated to help your Team Lead track project progress.
              </div>
            </>
          )}

          {activePage === "My Tasks" && (
            <>
              <div className="page-heading">
                <h1>My Tasks</h1>
                <p>View all tasks assigned to you by your Team Lead.</p>
              </div>

              <div className="content-card">
                <div className="card-heading">
                  <div>
                    <h2>Assigned Tasks</h2>
                    <p>{tasks.length} tasks assigned to you</p>
                  </div>
                  <input
                    className="search-input"
                    placeholder="Search tasks..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>

                <TaskTable tasks={visibleTasks} showStatus={true} />
              </div>
            </>
          )}

          {activePage === "Task Status" && (
            <>
              <div className="page-heading">
                <h1>Task Status</h1>
                <p>Monitor your work and update task progress.</p>
              </div>

              <div className="status-summary">
                <div className="status-box">
                  <span>Pending</span>
                  <strong>{pending}</strong>
                </div>
                <div className="status-box">
                  <span>In Progress</span>
                  <strong>{inProgress}</strong>
                </div>
                <div className="status-box">
                  <span>Completed</span>
                  <strong>{completed}</strong>
                </div>
              </div>

              <div className="content-card">
                <div className="card-heading">
                  <div>
                    <h2>Update Your Tasks</h2>
                    <p>Change status and update completion percentage.</p>
                  </div>
                  <input
                    className="search-input"
                    placeholder="Search tasks..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>

                {visibleTasks.map(task => (
                  <div className="task-progress-card" key={task.id}>
                    <div className="task-progress-top">
                      <div>
                        <h3>{task.name}</h3>
                        <p>{task.description}</p>
                      </div>
                      <span className={`status-badge ${statusClass(task.status)}`}>
                        {task.status}
                      </span>
                    </div>

                    <div className="progress-label">
                      <span>Task Progress</span>
                      <strong>{task.progress}%</strong>
                    </div>

                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>

                    <div className="update-controls">
                      <label>
                        Update Status
                        <select
                          value={task.status}
                          onChange={e => updateStatus(task.id, e.target.value)}
                        >
                          <option>Pending</option>
                          <option>In Progress</option>
                          <option>Completed</option>
                          <option>On Hold</option>
                        </select>
                      </label>

                      <label>
                        Progress (%)
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={task.progress}
                          onChange={e => {
                            const value = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                            updateProgress(task.id, value);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                ))}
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
    <div className="stat-card">
      <div>
        <p>{title}</p>
        <h2>{count.toString().padStart(2, "0")}</h2>
      </div>
      <div className={`stat-icon ${color}`}>{icon}</div>
    </div>
  );
}

function TaskTable({ tasks, showStatus }) {
  if (tasks.length === 0) {
    return <p className="empty-state">No tasks found.</p>;
  }

  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Task Name</th>
            <th>Priority</th>
            <th>Due Date</th>
            {showStatus && <th>Status</th>}
          </tr>
        </thead>
        <tbody>
          {tasks.map(task => (
            <tr key={task.id}>
              <td>
                <strong>{task.name}</strong>
                <small className="task-description">{task.description}</small>
              </td>
              <td>
                <span className={`priority ${task.priority.toLowerCase()}`}>
                  {task.priority}
                </span>
              </td>
              <td>{task.dueDate}</td>
              {showStatus && (
                <td>
                  <span className={`status-badge ${task.status.toLowerCase().replace(" ", "-")}`}>
                    {task.status}
                  </span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;