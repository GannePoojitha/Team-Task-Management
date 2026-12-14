import StatCard from "../../components/StatCard";
import { Link } from "react-router-dom";

function AdminDashboard() {

  return (
    <div>

      <div className="page-heading">
        <h1>Dashboard Overview</h1>
        <p>Monitor and manage all organizational tasks.</p>
      </div>

      <div className="stats-container">

        <StatCard
          title="Total Tasks"
          value="24"
          color="#e9e5ff"
          icon="📋"
        />

        <StatCard
          title="Pending Tasks"
          value="8"
          color="#fff0d8"
          icon="⏳"
        />

        <StatCard
          title="In Progress"
          value="10"
          color="#e0efff"
          icon="🔄"
        />

        <StatCard
          title="Completed"
          value="6"
          color="#ddf7e9"
          icon="✓"
        />

      </div>

      <div className="dashboard-sections">

        <div className="dashboard-card">

          <h3>Task Status</h3>

          <div className="task-status-list">

            <p>Pending <span>8</span></p>
            <div className="progress-bar">
              <div className="pending-progress"></div>
            </div>

            <p>In Progress <span>10</span></p>
            <div className="progress-bar">
              <div className="working-progress"></div>
            </div>

            <p>Completed <span>6</span></p>
            <div className="progress-bar">
              <div className="completed-progress"></div>
            </div>

          </div>

          <Link to="/admin/task-status">
            View Task Status →
          </Link>

        </div>

        <div className="dashboard-card">

          <h3>Process Tracking</h3>

          <h1 className="completion-number">25%</h1>

          <p>Overall task completion</p>

          <div className="progress-bar">
            <div className="completed-progress"></div>
          </div>

          <Link to="/admin/process-tracking">
            View Process Tracking →
          </Link>

        </div>

      </div>

      <div className="dashboard-card recent-tasks">

        <h3>Recent Tasks</h3>

        <table>

          <thead>
            <tr>
              <th>Task Name</th>
              <th>Employee</th>
              <th>Team</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>

            <tr>
              <td>Prepare Monthly Report</td>
              <td>Arun</td>
              <td>Operations</td>
              <td><span className="status working">In Progress</span></td>
            </tr>

            <tr>
              <td>Update User Records</td>
              <td>Priya</td>
              <td>Admin</td>
              <td><span className="status pending">Pending</span></td>
            </tr>

            <tr>
              <td>Review Project Workflow</td>
              <td>Rahul</td>
              <td>Development</td>
              <td><span className="status completed">Completed</span></td>
            </tr>

          </tbody>

        </table>

      </div>

    </div>
  );
}

export default AdminDashboard;