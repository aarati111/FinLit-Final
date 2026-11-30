
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import { useAuth } from "../../context/AuthContext";
import { KEYS, readString, remove } from "../../utils/storage";
import "../../styles/login.css";

export default function Login() {
  const { isLoggedIn, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  if (isLoggedIn && !message) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setMessage({
        type: "error",
        text: "Please enter your email and password.",
      });
      return;
    }

    try {
      setLoading(true);

      await login(normalizedEmail, password);

      setMessage({
        type: "success",
        text: "Login successful! Redirecting...",
      });

      const redirect = readString(KEYS.redirect);

      setTimeout(() => {
        if (redirect) remove(KEYS.redirect);
        navigate(redirect || "/", { replace: true });
      }, 800);
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message || "Invalid email or password.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-login">
      <Navbar />

      <section className="login-section">
        <div className="container">
          <div className="row login-wrapper g-0">
            <div className="col-lg-5">
              <div className="login-info">
                <img
                  src="/images/book logo.jpg"
                  alt="FinLit"
                  className="login-logo"
                />

                <h1>Welcome Back!</h1>

                <p>
                  Sign in to your FinLit account to purchase books, manage
                  your cart, make payments and track your orders.
                </p>

                {[
                  ["bi-cart-check", "Add and purchase financial literacy books"],
                  ["bi-qr-code", "Make secure QR payments"],
                  ["bi-receipt", "Access your digital receipts"],
                  ["bi-truck", "Track your book deliveries"],
                  ["bi-headset", "Submit and manage grievances"],
                ].map(([icon, text]) => (
                  <div className="login-benefit" key={icon}>
                    <i className={"bi " + icon}></i>
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="col-lg-7">
              <div className="login-form-area">
                <h2>Sign In</h2>

                <p className="login-subtitle">
                  Enter your account details to continue.
                </p>

                {message && (
                  <div
                    id="loginMessage"
                    className={
                      message.type === "error"
                        ? "error-message"
                        : "success-message"
                    }
                    style={{ display: "block" }}
                  >
                    {message.text}
                  </div>
                )}

                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label className="form-label">Email Address</label>

                    <input
                      type="email"
                      className="form-control"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Password</label>

                    <div className="password-wrapper">
                      <input
                        type={showPassword ? "text" : "password"}
                        className="form-control"
                        placeholder="Enter your password"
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

                  <div className="login-options">
                    <label className="remember-me">
                      <input type="checkbox" />
                      Remember me
                    </label>

                    <Link
                      to="/forgot-password"
                      className="forgot-password"
                    >
                      Forgot Password?
                    </Link>
                  </div>

                  <button
                    type="submit"
                    className="login-btn"
                    disabled={loading}
                  >
                    <i className="bi bi-box-arrow-in-right"></i>{" "}
                    {loading ? "Signing in..." : "Login"}
                  </button>
                </form>

                <div className="register-text">
                  Don't have an account?{" "}
                  <Link to="/register">Create an account</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
