
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../../services/api";

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });

    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const fullName = form.fullName.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();

    if (!fullName || !email || !phone || !form.password) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!/^[0-9]{10}$/.test(phone)) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }

    if (form.password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: fullName,
          email,
          phone,
          password: form.password,
        }),
      });

      setSuccess("Your account has been created successfully!");

      setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: { registered: true },
        });
      }, 1200);
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center py-5 px-3"
      style={{
        background: "linear-gradient(135deg, #f3eaff, #f8f9ff)",
      }}
    >
      <div
        className="card border-0 shadow-lg overflow-hidden"
        style={{ maxWidth: "950px", width: "100%", borderRadius: "18px" }}
      >
        <div className="row g-0">
          {/* Left Section */}
          <div
            className="col-md-5 d-flex flex-column justify-content-center text-white p-5"
            style={{
              background: "linear-gradient(145deg, #673ab7, #8e44ad)",
            }}
          >
            <h2 className="fw-bold mb-3">Join FinLit</h2>

            <h5 className="mb-3">Learn. Read. Grow.</h5>

            <p className="mb-4">
              Create your account and explore books that help you improve
              your financial knowledge and make better financial decisions.
            </p>

            <div className="mt-3">
              <div className="mb-3">
                <span className="me-2">✓</span>
                Explore educational books
              </div>

              <div className="mb-3">
                <span className="me-2">✓</span>
                Order books online
              </div>

              <div className="mb-3">
                <span className="me-2">✓</span>
                Track your orders
              </div>

              <div>
                <span className="me-2">✓</span>
                Access financial literacy resources
              </div>
            </div>
          </div>

          {/* Registration Form */}
          <div className="col-md-7 p-4 p-md-5">
            <div className="mb-4">
              <h3 className="fw-bold">Create Your Account</h3>

              <p className="text-muted">
                Enter your details to register as a customer.
              </p>
            </div>

            {error && (
              <div className="alert alert-danger py-2">
                {error}
              </div>
            )}

            {success && (
              <div className="alert alert-success py-2">
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Full Name
                </label>

                <input
                  type="text"
                  name="fullName"
                  className="form-control form-control-lg"
                  placeholder="Enter your full name"
                  value={form.fullName}
                  onChange={handleChange}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Email Address
                </label>

                <input
                  type="email"
                  name="email"
                  className="form-control form-control-lg"
                  placeholder="example@gmail.com"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Phone Number
                </label>

                <input
                  type="tel"
                  name="phone"
                  className="form-control form-control-lg"
                  placeholder="98XXXXXXXX"
                  value={form.phone}
                  onChange={handleChange}
                  maxLength="10"
                  autoComplete="tel"
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Password
                </label>

                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  className="form-control form-control-lg"
                  placeholder="Create a password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Confirm Password
                </label>

                <input
                  type={showPassword ? "text" : "password"}
                  name="confirmPassword"
                  className="form-control form-control-lg"
                  placeholder="Re-enter your password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="form-check mb-4">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="showPassword"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                />

                <label
                  className="form-check-label"
                  htmlFor="showPassword"
                >
                  Show password
                </label>
              </div>

              <button
                type="submit"
                className="btn btn-lg text-white w-100"
                style={{
                  background: "#7541bd",
                  borderRadius: "8px",
                }}
                disabled={loading}
              >
                {loading ? "Creating account..." : "Create Account"}
              </button>
            </form>

            <div className="text-center mt-4">
              <span className="text-muted">
                Already have an account?{" "}
              </span>

              <Link
                to="/login"
                className="fw-semibold text-decoration-none"
                style={{ color: "#7541bd" }}
              >
                Login
              </Link>
            </div>

            <div className="text-center mt-3">
              <Link
                to="/"
                className="text-muted text-decoration-none"
              >
                ← Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
