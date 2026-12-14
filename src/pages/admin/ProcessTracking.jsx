function ProcessTracking() {

  const processes = [
    {
      name: "Operations Process",
      employee: "Arun",
      progress: 80
    },
    {
      name: "Administration Process",
      employee: "Priya",
      progress: 60
    },
    {
      name: "Development Process",
      employee: "Rahul",
      progress: 90
    },
    {
      name: "Quality Process",
      employee: "Sneha",
      progress: 100
    }
  ];

  return (
    <div>

      <div className="page-heading">
        <h1>Process Tracking</h1>
        <p>Track task completion and workflow progress.</p>
      </div>

      <div className="dashboard-card">

        <h3>Team Process Progress</h3>

        {processes.map((process, index) => (

          <div className="process-item" key={index}>

            <div className="process-header">

              <div>
                <h4>{process.name}</h4>
                <p>Assigned to: {process.employee}</p>
              </div>

              <strong>{process.progress}%</strong>

            </div>

            <div className="progress-bar">
              <div
                className="process-progress"
                style={{ width: `${process.progress}%` }}
              ></div>
            </div>

          </div>

        ))}

      </div>

    </div>
  );
}

export default ProcessTracking;