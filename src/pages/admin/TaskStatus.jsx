function TaskStatus() {

  const tasks = [
    {
      id: 1,
      name: "Prepare Monthly Report",
      employee: "Arun",
      team: "Operations",
      status: "In Progress"
    },
    {
      id: 2,
      name: "Update User Records",
      employee: "Priya",
      team: "Administration",
      status: "Pending"
    },
    {
      id: 3,
      name: "Review Project Workflow",
      employee: "Rahul",
      team: "Development",
      status: "Completed"
    },
    {
      id: 4,
      name: "Verify Task Updates",
      employee: "Sneha",
      team: "Quality",
      status: "In Progress"
    }
  ];

  return (
    <div>

      <div className="page-heading">
        <h1>Task Status</h1>
        <p>Monitor all tasks and their current status.</p>
      </div>

      <div className="dashboard-card">

        <h3>All Tasks</h3>

        <table>

          <thead>
            <tr>
              <th>Task ID</th>
              <th>Task Name</th>
              <th>Employee</th>
              <th>Team</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>

            {tasks.map((task) => (

              <tr key={task.id}>

                <td>{task.id}</td>

                <td>{task.name}</td>

                <td>{task.employee}</td>

                <td>{task.team}</td>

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

    </div>
  );
}

export default TaskStatus;