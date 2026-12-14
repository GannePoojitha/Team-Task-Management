import { Outlet } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

function AdminLayout() {

  return (
    <div className="admin-layout">

      <Sidebar />

      <div className="main-content">

        <Navbar />

        <div className="page-area">
          <Outlet />
        </div>

      </div>

    </div>
  );
}

export default AdminLayout;