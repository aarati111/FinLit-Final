
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "../../styles/admin-login.css";

export default function AdminLogin() {
  const { isAdmin, adminLogin } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState(
    location.state?.denied
      ? { type: "error", text: "Admin access required." }
      : null
  );

  if (isAdmin && !message?.redirecting) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);

    if (!email.trim() || !password) {
      setMessage({
        type: "error",
        text: "Please enter your email and password.",
      });
      return;
    }

    try {
      setLoading(true);

      await adminLogin({
        email: email.trim().toLowerCase(),
        password,
      });

      setMessage({
        type: "success",
        text: "Login successful! Redirecting...",
        redirecting: true,
      });

      setTimeout(() => {
        navigate("/admin/dashboard", { replace: true });
      }, 600);
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message || "Invalid admin email or password.",
      });
    } finally {
      setLoading(false);
    }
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

        <p className="admin-login-sub">
          Enter your administrator account to continue.
        </p>

        {message && (
          <div className={"admin-message " + message.type}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label">Email Address</label>

            <input
              type="email"
              className="form-control"
              placeholder="Enter admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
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
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                <i
                  className={
                    "bi " +
                    (showPassword ? "bi-eye-slash" : "bi-eye")
                  }
                ></i>
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="admin-login-btn"
            disabled={loading}
          >
            <i className="bi bi-box-arrow-in-right me-1"></i>
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <Link to="/" className="back-site">
          Back to website
        </Link>
      </div>
    </div>
  );
}
