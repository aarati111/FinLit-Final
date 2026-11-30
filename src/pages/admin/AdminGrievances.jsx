
import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";
import "../../styles/grievances.css";

const STATUSES = ["Pending", "In Progress", "Resolved", "Rejected"];

export default function AdminGrievances() {
  const [grievances, setGrievances] = useState([]);
  const [responseDrafts, setResponseDrafts] = useState({});
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState("");

  async function loadGrievances() {
    try {
      setError("");
      const data = await apiRequest("/admin/grievances");
      const list = data.grievances || data.data?.grievances || [];

      setGrievances(list);

      setResponseDrafts((previous) => {
        const drafts = { ...previous };
        list.forEach((g) => {
          if (drafts[g.id] === undefined) {
            drafts[g.id] = g.response || "";
          }
        });
        return drafts;
      });
    } catch (err) {
      setError(err.message || "Failed to load grievances.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGrievances();
  }, []);

  async function updateStatus(g, status) {
    try {
      setSavingId(g.id);
      setError("");

      const data = await apiRequest(
        `/admin/grievances/${encodeURIComponent(g.id)}`,
        {
          method: "PATCH",
          body: { status },
        }
      );

      const updated = data.grievance || data.data?.grievance;

      if (updated) {
        setGrievances((previous) =>
          previous.map((item) => item.id === g.id ? updated : item)
        );
        setResponseDrafts((previous) => ({
          ...previous,
          [g.id]: updated.response || "",
        }));
      } else {
        await loadGrievances();
      }
    } catch (err) {
      setError(err.message || "Failed to update grievance status.");
    } finally {
      setSavingId("");
    }
  }

  async function saveResponse(g) {
    try {
      setSavingId(g.id);
      setError("");

      const data = await apiRequest(
        `/admin/grievances/${encodeURIComponent(g.id)}`,
        {
          method: "PATCH",
          body: {
            status: g.status,
            response: responseDrafts[g.id] || "",
          },
        }
      );

      const updated = data.grievance || data.data?.grievance;

      if (updated) {
        setGrievances((previous) =>
          previous.map((item) => item.id === g.id ? updated : item)
        );
        setResponseDrafts((previous) => ({
          ...previous,
          [g.id]: updated.response || "",
        }));
      } else {
        await loadGrievances();
      }
    } catch (err) {
      setError(err.message || "Failed to save admin response.");
    } finally {
      setSavingId("");
    }
  }

  const filtered = grievances.filter((g) => {
    const searchText = search.toLowerCase();

    const matchesSearch = [
      g.id,
      g.subject,
      g.customerEmail,
      g.customerName,
      g.message,
    ].some((value) =>
      String(value || "").toLowerCase().includes(searchText)
    );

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
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="mb-0">Customer Complaints</h5>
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

          {error && (
            <div className="alert alert-danger">{error}</div>
          )}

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
                {STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <p className="text-muted">Loading grievances...</p>
          ) : !filtered.length ? (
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
                  <p>
                    <strong>Date:</strong>{" "}
                    {g.createdAt
                      ? new Date(g.createdAt).toLocaleString()
                      : "N/A"}
                  </p>
                  <p><strong>Description:</strong> {g.message}</p>
                </div>

                <label>Admin Response</label>
                <textarea
                  className="form-control mb-3"
                  rows="3"
                  value={responseDrafts[g.id] ?? ""}
                  onChange={(e) =>
                    setResponseDrafts((previous) => ({
                      ...previous,
                      [g.id]: e.target.value,
                    }))
                  }
                  placeholder="Write a response to the customer..."
                />

                <button
                  type="button"
                  className="btn btn-primary mb-3"
                  onClick={() => saveResponse(g)}
                  disabled={savingId === g.id}
                >
                  {savingId === g.id ? "Saving..." : "Save Response"}
                </button>

                <label>Update Status</label>
                <select
                  className="form-select"
                  value={g.status}
                  disabled={savingId === g.id}
                  onChange={(e) => updateStatus(g, e.target.value)}
                >
                  {STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
