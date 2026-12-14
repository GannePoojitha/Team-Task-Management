import { useNavigate } from "react-router-dom";

function Navbar() {

  const navigate = useNavigate();

  const logout = () => {
    sessionStorage.removeItem("tm_logged_in");
    navigate("/login");
  };

  return (
    <div className="navbar">

      <h3>Admin Dashboard</h3>

      <div className="navbar-right">

        <span>Welcome, Admin</span>

        <button onClick={logout}>
          Logout
        </button>

      </div>

    </div>
  );
}

export default Navbar;