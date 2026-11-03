
import { useState } from "react";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { useAuth } from "../../context/AuthContext";
import "../../styles/grievances.css";

const STORAGE_KEY = "finlit_grievances";

function getGrievances() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

export default function Grievances() {
  const { user } = useAuth();

  const [form, setForm] = useState({
    category: "Order / Delivery",
    orderId: "",
    subject: "",
    description: "",
  });

  const [message, setMessage] = useState("");

  const [grievances, setGrievances] = useState(() =>
    getGrievances().filter(
      (g) => g.customerEmail === user?.email
    )
  );

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function submitGrievance(e) {
    e.preventDefault();
    setMessage("");

    if (!form.subject.trim() || !form.description.trim()) {
      setMessage("Please fill in all required fields.");
      return;
    }

    const grievance = {
      id: "GRV" + Date.now().toString().slice(-8),
      customerName: user?.name || "Customer",
      customerEmail: user?.email || "",
      category: form.category,
      orderId: form.orderId.trim(),
      subject: form.subject.trim(),
      description: form.description.trim(),
      response: "",
      status: "Pending",
      createdAt: new Date().toISOString(),
    };

    const allGrievances = getGrievances();
    allGrievances.push(grievance);

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(allGrievances)
    );

    setGrievances(
      allGrievances.filter(
        (g) => g.customerEmail === user?.email
      )
    );

    setForm({
      category: "Order / Delivery",
      orderId: "",
      subject: "",
      description: "",
    });

    setMessage(
      `Grievance submitted successfully. Your complaint ID is ${grievance.id}`
    );
  }

  // Display admin response or a message based on grievance status
  function getAdminResponse(g) {
    if (g.response?.trim()) {
      return g.response;
    }

    switch (g.status?.toLowerCase()) {
      case "pending":
        return "Your grievance is awaiting admin review.";

      case "in-progress":
        return "Your grievance is currently being reviewed.";

      case "approved":
        return "Your grievance has been approved.";

      case "rejected":
        return "Your grievance has been rejected.";

      case "resolved":
        return "Your grievance has been resolved.";

      default:
        return "No response available.";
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
                  <div className="grievance-message">
                    {message}
                  </div>
                )}

                <form onSubmit={submitGrievance}>
                  <label>Grievance Category *</label>
                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    required
                  >
                    <option>Order / Delivery</option>
                    <option>Payment Problem</option>
                    <option>Book Quality</option>
                    <option>Refund / Return</option>
                    <option>Website Problem</option>
                    <option>Account Problem</option>
                    <option>Other</option>
                  </select>

                  <label>Order ID (if applicable)</label>
                  <input
                    name="orderId"
                    value={form.orderId}
                    onChange={handleChange}
                    placeholder="e.g. FIN12345678"
                  />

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
                    placeholder="Explain your problem in detail..."
                  />

                  <button type="submit" className="grievance-submit">
                    <i className="bi bi-send me-2"></i>
                    Submit Grievance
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
            <h3>My Grievances</h3>

            {!grievances.length ? (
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
                    {grievances
                      .slice()
                      .reverse()
                      .map((g) => (
                        <tr key={g.id}>
                          <td>{g.id}</td>
                          <td>{g.subject}</td>
                          <td>{g.category}</td>
                          <td>
                            {new Date(g.createdAt).toLocaleDateString()}
                          </td>

                          <td>
                            <span
                              className={
                                "grievance-status " +
                                g.status.toLowerCase().replace(/\s+/g, "-")
                              }
                            >
                              {g.status}
                            </span>
                          </td>

                          {/* Dynamic Admin Response */}
                          <td>
                            {getAdminResponse(g)}
                          </td>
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
