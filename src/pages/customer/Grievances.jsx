
import { useEffect, useState } from "react";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../services/api";
import "../../styles/grievances.css";

export default function Grievances() {
  const { user } = useAuth();

  const [form, setForm] = useState({
    category: "Order",
    orderId: "",
    subject: "",
    description: "",
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [grievances, setGrievances] = useState([]);

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");

  async function loadGrievances() {
    try {
      setError("");
      const data = await apiRequest("/grievances");
      setGrievances(data.grievances || data.data?.grievances || []);
    } catch (err) {
      setError(err.message || "Failed to load your grievances.");
    } finally {
      setLoading(false);
    }
  }

  async function loadOrders() {
    try {
      setOrdersError("");
      setOrdersLoading(true);

      const result = await apiRequest("/orders");
      setOrders(result.orders || []);
    } catch (err) {
      setOrdersError(err.message || "Failed to load your orders.");
    } finally {
      setOrdersLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadGrievances();
      loadOrders();
    }
  }, [user]);

  function handleChange(e) {
    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  }

  function formatOrderDate(order) {
    const date = order.createdAt || order.orderDate;

    if (!date) return "Date unavailable";

    return new Date(date).toLocaleDateString();
  }

  async function submitGrievance(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!form.subject.trim() || !form.description.trim()) {
      setError("Please fill in all required fields.");
      return;
    }

    try {
      setSubmitting(true);

      const data = await apiRequest("/grievances", {
        method: "POST",
        body: {
          category: form.category,
          orderId: form.orderId || undefined,
          subject: form.subject.trim(),
          message: form.description.trim(),
        },
      });

      const submitted = data.grievance || data.data?.grievance;

      setForm({
        category: "Order",
        orderId: "",
        subject: "",
        description: "",
      });

      setMessage(
        `Grievance submitted successfully. Your complaint ID is ${
          submitted?.id || "available below"
        }.`
      );

      await loadGrievances();
    } catch (err) {
      setError(err.message || "Failed to submit your grievance.");
    } finally {
      setSubmitting(false);
    }
  }

  function getAdminResponse(g) {
    if (g.response?.trim()) {
      return g.response;
    }

    switch (g.status?.toLowerCase()) {
      case "pending":
        return "Your grievance is awaiting admin review.";
      case "in progress":
        return "Your grievance is currently being reviewed.";
      case "resolved":
        return "Your grievance has been resolved.";
      case "rejected":
        return "Your grievance has been rejected.";
      default:
        return "No response available yet.";
    }
  }

  return (
    <div className="page-grievances">
      <Navbar />

      <section className="grievance-section">
        <div className="container">
          <div className="grievance-header">
            <span>FINLIT CUSTOMER SUPPORT</span>
            <h1>Grievances & Complaints</h1>
            <p>
              Facing a problem? Tell us about it.
              We are here to help you.
            </p>
          </div>

          <div className="row g-4">
            <div className="col-lg-7">
              <div className="grievance-card">
                <h3>Submit a Grievance</h3>

                {message && (
                  <div className="grievance-message">{message}</div>
                )}

                {error && (
                  <div className="alert alert-danger">{error}</div>
                )}

                <form onSubmit={submitGrievance}>
                  <label>Grievance Category *</label>
                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    required
                  >
                    <option value="Order">Order</option>
                    <option value="Payment">Payment</option>
                    <option value="Delivery">Delivery</option>
                    <option value="Book Quality">Book Quality</option>
                    <option value="Account">Account</option>
                    <option value="Other">Other</option>
                  </select>

                  <label>Related Order (Optional)</label>
                  <select
                    name="orderId"
                    value={form.orderId}
                    onChange={handleChange}
                    disabled={ordersLoading || orders.length === 0}
                  >
                    <option value="">
                      {ordersLoading
                        ? "Loading your orders..."
                        : orders.length === 0
                        ? "No previous orders found"
                        : "Select an order (if applicable)"}
                    </option>

                    {orders.map((order) => (
                      <option
                        key={order.orderId}
                        value={order.orderId}
                      >
                        {order.orderId} - {formatOrderDate(order)}
                      </option>
                    ))}
                  </select>

                  {ordersError && (
                    <small className="text-danger d-block mt-1">
                      {ordersError}
                    </small>
                  )}

                  {!ordersLoading && orders.length === 0 && !ordersError && (
                    <small className="text-muted d-block mt-1">
                      You can still submit a general complaint without an Order ID.
                    </small>
                  )}

                  <label>Subject *</label>
                  <input
                    name="subject"
                    value={form.subject}
                    onChange={handleChange}
                    required
                    placeholder="Enter complaint subject"
                  />

                  <label>Describe Your Problem *</label>
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    required
                    rows="5"
                    placeholder="Explain your problem..."
                  />

                  <button
                    type="submit"
                    className="grievance-submit"
                    disabled={submitting}
                  >
                    <i className="bi bi-send me-2"></i>
                    {submitting ? "Submitting..." : "Submit Grievance"}
                  </button>
                </form>
              </div>
            </div>

            <div className="col-lg-5">
              <div className="grievance-card support-card">
                <h3>How It Works</h3>

                <div className="support-step">
                  <i className="bi bi-file-earmark-text"></i>
                  <div>
                    <strong>1. Submit Complaint</strong>
                    <p>Describe the issue you are facing.</p>
                  </div>
                </div>

                <div className="support-step">
                  <i className="bi bi-search"></i>
                  <div>
                    <strong>2. Admin Reviews</strong>
                    <p>Our admin will review your grievance.</p>
                  </div>
                </div>

                <div className="support-step">
                  <i className="bi bi-chat-dots"></i>
                  <div>
                    <strong>3. Receive Response</strong>
                    <p>Check the response and complaint status below.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grievance-card mt-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3 className="mb-0">My Grievances</h3>

              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={loadGrievances}
                disabled={loading}
              >
                <i className="bi bi-arrow-clockwise me-2"></i>
                Refresh
              </button>
            </div>

            {loading ? (
              <p className="text-muted">Loading your grievances...</p>
            ) : !grievances.length ? (
              <p className="text-muted">
                You have not submitted any grievances yet.
              </p>
            ) : (
              <div className="table-responsive">
                <table className="table grievance-table">
                  <thead>
                    <tr>
                      <th>Complaint ID</th>
                      <th>Subject</th>
                      <th>Category</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Admin Response</th>
                    </tr>
                  </thead>

                  <tbody>
                    {grievances.map((g) => (
                      <tr key={g.id}>
                        <td>{g.id}</td>
                        <td>{g.subject}</td>
                        <td>{g.category}</td>
                        <td>
                          {g.createdAt
                            ? new Date(g.createdAt).toLocaleDateString()
                            : "N/A"}
                        </td>
                        <td>
                          <span
                            className={
                              "grievance-status " +
                              (g.status || "").toLowerCase().replace(/\s+/g, "-")
                            }
                          >
                            {g.status}
                          </span>
                        </td>
                        <td>{getAdminResponse(g)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      <Footer variant="simple" />
    </div>
  );
}
