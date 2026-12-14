import { NavLink } from "react-router-dom";

function Sidebar() {

  return (
    <div className="sidebar">

      <h2 className="sidebar-title">TaskManager</h2>

      <p className="sidebar-heading">MAIN MENU</p>

      <nav>

        <NavLink to="/admin" end>
          ▦ Dashboard
        </NavLink>

        <NavLink to="/admin/task-status">
          ☑ Task Status
        </NavLink>

        <NavLink to="/admin/process-tracking">
          ◷ Process Tracking
        </NavLink>

      </nav>

      <div className="sidebar-bottom">
        <p>Administrator</p>
      </div>

    </div>
  );
}

export default Sidebar;