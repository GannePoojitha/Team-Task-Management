import { useState } from "react";
import { useNavigate } from "react-router-dom";

function Login() {

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleLogin = (e) => {
    e.preventDefault();

    if (
      username.trim() === "admin" &&
      password === "admin123"
    ) {
      sessionStorage.setItem("tm_logged_in", "true");
      navigate("/admin");
    } else {
      setError("Invalid username or password");
    }
  };

  return (
    <div className="login-container">

      <div className="login-left">
        <h1>Task Management System</h1>

        <p>
          Manage your tasks, monitor progress
          and organize your team efficiently.
        </p>
      </div>

      <div className="login-right">

        <form className="login-form" onSubmit={handleLogin}>

          <h2>Welcome Back!</h2>

          <p>Sign in to your account</p>

          <label>Username</label>

          <input
            type="text"
            placeholder="Enter username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />

          <label>Password</label>

          <div className="password-box">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          {error && <p className="error">{error}</p>}

          <button type="submit" className="login-button">
            Login
          </button>

          

        </form>

      </div>
    </div>
  );
}

export default Login;