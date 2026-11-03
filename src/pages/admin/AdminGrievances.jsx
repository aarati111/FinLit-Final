
import { useState } from "react";
import "../../styles/grievances.css";

const STORAGE_KEY = "finlit_grievances";

function getGrievances() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

export default function AdminGrievances() {
  const [grievances, setGrievances] = useState(getGrievances);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  function updateGrievance(id, field, value) {
    const updated = grievances.map((g) =>
      g.id === id ? { ...g, [field]: value } : g
    );

    setGrievances(updated);

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(updated)
    );
  }

  const filtered = grievances.filter((g) => {
    const matchesSearch =
      g.id.toLowerCase().includes(search.toLowerCase()) ||
      g.subject.toLowerCase().includes(search.toLowerCase()) ||
      g.customerEmail.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" || g.status === filter;

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="admin-grievances">
      <div className="container py-5">
        <div className="admin-grievance-header">
          <span>FINLIT ADMIN PANEL</span>
          <h1>Grievance Management</h1>
          <p>Review and manage customer complaints.</p>
        </div>

        <div className="grievance-stats">
          <div>
            <span>Total Grievances</span>
            <h3>{grievances.length}</h3>
          </div>

          <div>
            <span>Pending</span>
            <h3>
              {grievances.filter((g) => g.status === "Pending").length}
            </h3>
          </div>

          <div>
            <span>Resolved</span>
            <h3>
              {grievances.filter((g) => g.status === "Resolved").length}
            </h3>
          </div>
        </div>

        <div className="grievance-card">
          <div className="row g-3 mb-4">
            <div className="col-md-6">
              <input
                className="form-control"
                placeholder="Search by complaint ID, subject or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="col-md-4">
              <select
                className="form-select"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option>All</option>
                <option>Pending</option>
                <option>In Progress</option>
                <option>Resolved</option>
                <option>Rejected</option>
              </select>
            </div>
          </div>

          {!filtered.length ? (
            <p className="text-muted">No grievances found.</p>
          ) : (
            filtered.map((g) => (
              <div className="admin-grievance-item" key={g.id}>
                <div className="admin-grievance-top">
                  <div>
                    <h5>{g.subject}</h5>
                    <small>{g.id}</small>
                  </div>

                  <span
                    className={
                      "grievance-status " +
                      g.status.toLowerCase().replace(/\s+/g, "-")
                    }
                  >
                    {g.status}
                  </span>
                </div>

                <div className="admin-grievance-details">
                  <p><strong>Customer:</strong> {g.customerName}</p>
                  <p><strong>Email:</strong> {g.customerEmail}</p>
                  <p><strong>Category:</strong> {g.category}</p>
                  <p><strong>Order ID:</strong> {g.orderId || "N/A"}</p>
                  <p><strong>Date:</strong> {new Date(g.createdAt).toLocaleString()}</p>
                  <p><strong>Description:</strong> {g.description}</p>
                </div>

                <label>Admin Response</label>
                <textarea
                  className="form-control mb-3"
                  rows="3"
                  value={g.response || ""}
                  onChange={(e) =>
                    updateGrievance(g.id, "response", e.target.value)
                  }
                  placeholder="Write a response to the customer..."
                />

                <label>Update Status</label>
                <select
                  className="form-select"
                  value={g.status}
                  onChange={(e) =>
                    updateGrievance(g.id, "status", e.target.value)
                  }
                >
                  <option>Pending</option>
                  <option>In Progress</option>
                  <option>Resolved</option>
                  <option>Rejected</option>
                </select>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
