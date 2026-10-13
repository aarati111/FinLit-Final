import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "../../styles/admin-login.css";

// DEMO CREDENTIALS - change these. This is frontend-only; real admin
// authentication has to be checked on the server (Node.js + MySQL) later.
const ADMIN_CREDENTIALS = {
  email: "admin@finlit.com",
  password: "admin123",
  name: "Administrator",
};

export default function AdminLogin() {
  const { isAdmin, adminLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState(
    location.state?.denied ? { type: "error", text: "Admin access required." } : null
  );

  if (isAdmin && !message?.redirecting) return <Navigate to="/admin/dashboard" replace />;

  function handleSubmit(e) {
    e.preventDefault();
    if (email.trim() === "" || password === "") {
      setMessage({ type: "error", text: "Please enter your email and password." });
      return;
    }
    if (
      email.trim().toLowerCase() !== ADMIN_CREDENTIALS.email ||
      password !== ADMIN_CREDENTIALS.password
    ) {
      setMessage({ type: "error", text: "Invalid admin email or password." });
      return;
    }
    setMessage({ type: "success", text: "Login successful! Redirecting...", redirecting: true });
    adminLogin({ name: ADMIN_CREDENTIALS.name, email: ADMIN_CREDENTIALS.email });
    setTimeout(() => navigate("/admin/dashboard", { replace: true }), 600);
  }

  return (
    <div className="page-admin-login">
      <div className="admin-login-card">
        <div className="admin-login-brand">
          <img src="/images/book logo.jpg" alt="FinLit" />
          <div>
            <strong>FinLit</strong>
            <span>Administration</span>
          </div>
        </div>

        <h2>Admin Sign In</h2>
        <p className="admin-login-sub">Enter your administrator account to continue.</p>

        {message && <div className={"admin-message " + message.type}>{message.text}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-control"
              placeholder="Enter admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="mb-3">
            <label className="form-label">Password</label>
            <div className="password-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                className="form-control"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                <i className={"bi " + (showPassword ? "bi-eye-slash" : "bi-eye")}></i>
              </button>
            </div>
          </div>

          <button type="submit" className="admin-login-btn">
            <i className="bi bi-box-arrow-in-right me-1"></i> Login
          </button>
        </form>

        <Link to="/" className="back-site">Back to website</Link>
      </div>
    </div>
  );
}
