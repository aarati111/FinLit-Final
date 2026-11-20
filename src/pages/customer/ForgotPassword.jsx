
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KEYS, read, write } from "../../utils/storage";

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  function handleEmailSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    const users = read(KEYS.users, []);

    const customer = users.find(
      (user) =>
        user.email?.toLowerCase() === normalizedEmail &&
        user.role === "customer"
    );

    if (!customer) {
      setError("No customer account was found with this email address.");
      return;
    }

    // Demo OTP only. A backend will later send this to the customer's email.
    const demoOtp = String(
      Math.floor(100000 + Math.random() * 900000)
    );

    setGeneratedOtp(demoOtp);
    setEmail(normalizedEmail);
    setStep(2);

    setMessage("Demo OTP generated. Use the OTP displayed below to continue.");
  }

  function handlePasswordReset(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (otp.trim() !== generatedOtp) {
      setError("Incorrect OTP. Please check and try again.");
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const users = read(KEYS.users, []);

    const updatedUsers = users.map((user) => {
      if (
        user.email?.toLowerCase() === email &&
        user.role === "customer"
      ) {
        return {
          ...user,
          password: newPassword,
        };
      }

      return user;
    });

    write(KEYS.users, updatedUsers);

    setMessage("Your password has been changed successfully.");

    setTimeout(() => {
      navigate("/login", { replace: true });
    }, 1500);
  }

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center p-3"
      style={{
        background: "linear-gradient(135deg, #f3eaff, #f8f9ff)",
      }}
    >
      <div
        className="card border-0 shadow-lg p-4 p-md-5"
        style={{
          maxWidth: "480px",
          width: "100%",
          borderRadius: "18px",
        }}
      >
        <div className="text-center mb-4">
          <div
            className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
            style={{
              width: "65px",
              height: "65px",
              background: "#eee4ff",
              color: "#7541bd",
              fontSize: "28px",
            }}
          >
            <i className="bi bi-shield-lock"></i>
          </div>

          <h3 className="fw-bold">Forgot Password?</h3>

          <p className="text-muted mb-0">
            {step === 1
              ? "Enter your registered email address to reset your password."
              : "Verify the demo OTP and create your new password."}
          </p>
        </div>

        {error && (
          <div className="alert alert-danger py-2">{error}</div>
        )}

        {message && (
          <div className="alert alert-success py-2">{message}</div>
        )}

        {step === 1 && (
          <form onSubmit={handleEmailSubmit}>
            <div className="mb-3">
              <label className="form-label fw-semibold">
                Email Address
              </label>

              <input
                type="email"
                className="form-control form-control-lg"
                placeholder="Enter your registered email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-lg text-white w-100"
              style={{ background: "#7541bd" }}
            >
              Continue
            </button>
          </form>
        )}

        {step === 2 && (
          <>
            <div className="alert alert-warning">
              <strong>Frontend testing OTP:</strong>
              <div className="fs-4 fw-bold text-center mt-2">
                {generatedOtp}
              </div>
              <small>
                This OTP is displayed only for demonstration. Real email
                verification will be connected by the backend developer.
              </small>
            </div>

            <form onSubmit={handlePasswordReset}>
              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Enter OTP
                </label>

                <input
                  type="text"
                  className="form-control form-control-lg"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  maxLength="6"
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  New Password
                </label>

                <input
                  type={showPassword ? "text" : "password"}
                  className="form-control form-control-lg"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Confirm New Password
                </label>

                <input
                  type={showPassword ? "text" : "password"}
                  className="form-control form-control-lg"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-check mb-4">
                <input
                  type="checkbox"
                  className="form-check-input"
                  id="showNewPassword"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                />

                <label
                  className="form-check-label"
                  htmlFor="showNewPassword"
                >
                  Show password
                </label>
              </div>

              <button
                type="submit"
                className="btn btn-lg text-white w-100"
                style={{ background: "#7541bd" }}
              >
                Reset Password
              </button>
            </form>
          </>
        )}

        <div className="text-center mt-4">
          <Link
            to="/login"
            className="text-decoration-none fw-semibold"
            style={{ color: "#7541bd" }}
          >
            <i className="bi bi-arrow-left"></i> Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
