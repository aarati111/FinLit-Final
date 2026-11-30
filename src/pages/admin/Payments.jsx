
import { useEffect, useMemo, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import { apiRequest } from "../../services/api";
import { money } from "../../utils/storage";
import "../../styles/admin-payments.css";

const STATUS_CLASS = {
  Paid: "status-paid",
  Failed: "status-failed",
};

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionReference, setActionReference] = useState(null);

  const [selectedPayment, setSelectedPayment] = useState(null);
  const [transactionId, setTransactionId] = useState("");
  const [amountReceived, setAmountReceived] = useState("");
  const [adminNote, setAdminNote] = useState("");

  const [actionType, setActionType] = useState("");

  const loadPayments = async () => {
    try {
      setError("");
      setLoading(true);

      const response = await apiRequest("/admin/payments");

      setPayments(
        Array.isArray(response.payments) ? response.payments : []
      );
    } catch (err) {
      setError(err.message || "Unable to load payment records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  const paid = payments.filter((p) => p.status === "Paid");
  const pending = payments.filter((p) => p.status === "Pending");
  const failed = payments.filter((p) => p.status === "Failed");

  const revenue = paid.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return payments
      .filter((p) => {
        const status = p.status || "Pending";

        const matchesSearch =
          String(p.reference || "").toLowerCase().includes(q) ||
          String(p.orderId || "").toLowerCase().includes(q) ||
          String(p.userName || "").toLowerCase().includes(q) ||
          String(p.email || "").toLowerCase().includes(q) ||
          String(p.transactionId || "").toLowerCase().includes(q);

        return (
          matchesSearch &&
          (statusFilter === "All" || status === statusFilter)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.date || 0) - new Date(a.date || 0)
      );
  }, [payments, search, statusFilter]);

  const openAction = (payment, type) => {
    setSelectedPayment(payment);
    setActionType(type);
    setTransactionId(payment.transactionId || "");
    setAmountReceived(String(payment.amount || ""));
    setAdminNote("");
    setError("");
  };

  const closeAction = () => {
    setSelectedPayment(null);
    setActionType("");
    setTransactionId("");
    setAmountReceived("");
    setAdminNote("");
  };

  const submitAction = async (e) => {
    e.preventDefault();

    if (!selectedPayment) return;

    const reference = selectedPayment.reference;

    try {
      setActionReference(reference);
      setError("");

      if (actionType === "verify") {
        if (!transactionId.trim()) {
          setError("Enter the transaction ID before verifying.");
          return;
        }

        if (!amountReceived || Number(amountReceived) <= 0) {
          setError("Enter a valid amount received.");
          return;
        }

        await apiRequest(
          `/admin/payments/${encodeURIComponent(reference)}/verify`,
          {
            method: "POST",
            body: JSON.stringify({
              transactionId: transactionId.trim(),
              amountReceived: Number(amountReceived),
              note: adminNote.trim(),
            }),
          }
        );
      } else {
        if (!adminNote.trim()) {
          setError("Please enter a reason for rejecting this payment.");
          return;
        }

        const confirmed = window.confirm(
          "Are you sure you want to reject this payment? The order will be cancelled and its stock will be restored."
        );

        if (!confirmed) return;

        await apiRequest(
          `/admin/payments/${encodeURIComponent(reference)}/reject`,
          {
            method: "POST",
            body: JSON.stringify({
              note: adminNote.trim(),
            }),
          }
        );
      }

      closeAction();
      await loadPayments();
    } catch (err) {
      setError(err.message || "Unable to process this payment.");
    } finally {
      setActionReference(null);
    }
  };

  return (
    <AdminLayout
      pageClass="page-admin-payments"
      title="Payments"
      subtitle="Monitor customer payments and transaction records."
    >
      {error && (
        <div className="alert alert-danger mb-3">
          {error}
        </div>
      )}

      <div className="stats-grid">
        <AdminCard
          icon="bi-credit-card"
          label="Total Payments"
          value={payments.length}
        />

        <AdminCard
          icon="bi-check-circle"
          label="Successful Payments"
          value={paid.length}
        />

        <AdminCard
          icon="bi-cash-stack"
          label="Total Revenue"
          value={money(revenue)}
        />

        <AdminCard
          icon="bi-hourglass-split"
          label="Pending Payments"
          value={pending.length}
        />
      </div>

      <div className="filter-card">
        <div className="filter-row">
          <div className="search-box">
            <i className="bi bi-search"></i>

            <input
              type="text"
              placeholder="Search payment reference, order or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Status</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
          </select>

          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={loadPayments}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise me-1"></i>
            Refresh
          </button>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h2>Payment Transactions</h2>

          <span className="payment-count">
            {filtered.length +
              (filtered.length === 1 ? " payment" : " payments")}
          </span>
        </div>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Payment Reference</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Transaction ID</th>
                <th>Status</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9">
                    <div className="empty-state">
                      <strong>Loading payments...</strong>
                    </div>
                  </td>
                </tr>
              ) : !filtered.length ? (
                <tr>
                  <td colSpan="9">
                    <div className="empty-state">
                      <i className="bi bi-credit-card-2-front"></i>
                      <strong>No payment records found</strong>
                      <div>
                        Payment transactions will appear here after
                        customers place orders.
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((p, i) => {
                  const status = p.status || "Pending";

                  return (
                    <tr key={p.reference || i}>
                      <td>
                        <span className="reference">
                          {p.reference || "-"}
                        </span>
                      </td>

                      <td>
                        <span className="order-id">
                          {p.orderId || "-"}
                        </span>
                      </td>

                      <td>
                        <div className="customer-name">
                          {p.userName || "Customer"}
                        </div>
                        <div className="customer-email">
                          {p.email || "-"}
                        </div>
                      </td>

                      <td>
                        <span className="amount">
                          {money(p.amount)}
                        </span>
                      </td>

                      <td>
                        <span className="method-badge">
                          {p.method || "QR Payment"}
                        </span>
                      </td>

                      <td>
                        {p.transactionId || "-"}
                      </td>

                      <td>
                        <span
                          className={
                            "status-badge " +
                            (STATUS_CLASS[status] || "status-pending")
                          }
                        >
                          {status}
                        </span>
                      </td>

                      <td>
                        {p.date
                          ? new Date(p.date).toLocaleDateString()
                          : "-"}
                      </td>

                      <td>
                        {status === "Pending" ? (
                          <div className="d-flex flex-column gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-success"
                              onClick={() => openAction(p, "verify")}
                            >
                              Verify
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => openAction(p, "reject")}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-muted">
                            {status === "Paid" ? "Verified" : "Rejected"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verify / Reject Modal */}
      {selectedPayment && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={submitAction}>
                <div className="modal-header">
                  <h5 className="modal-title">
                    {actionType === "verify"
                      ? "Verify Customer Payment"
                      : "Reject Customer Payment"}
                  </h5>

                  <button
                    type="button"
                    className="btn-close"
                    onClick={closeAction}
                    disabled={!!actionReference}
                  ></button>
                </div>

                <div className="modal-body">
                  <p>
                    Payment reference:{" "}
                    <strong>{selectedPayment.reference}</strong>
                  </p>

                  <p>
                    Order ID:{" "}
                    <strong>{selectedPayment.orderId}</strong>
                  </p>

                  <p>
                    Amount due:{" "}
                    <strong>{money(selectedPayment.amount)}</strong>
                  </p>

                  {actionType === "verify" ? (
                    <>
                      <div className="mb-3">
                        <label className="form-label">
                          Transaction ID
                        </label>

                        <input
                          className="form-control"
                          value={transactionId}
                          onChange={(e) =>
                            setTransactionId(e.target.value)
                          }
                          required
                          minLength={4}
                          maxLength={100}
                        />
                      </div>

                      <div className="mb-3">
                        <label className="form-label">
                          Amount Actually Received (Rs.)
                        </label>

                        <input
                          type="number"
                          className="form-control"
                          value={amountReceived}
                          onChange={(e) =>
                            setAmountReceived(e.target.value)
                          }
                          min="0.01"
                          step="0.01"
                          required
                        />
                      </div>
                    </>
                  ) : (
                    <div className="alert alert-warning">
                      Rejecting this payment will mark it as Failed,
                      cancel the order, and restore its book stock.
                    </div>
                  )}

                  <div className="mb-3">
                    <label className="form-label">
                      {actionType === "verify"
                        ? "Admin Note (Optional)"
                        : "Reason for Rejection"}
                    </label>

                    <textarea
                      className="form-control"
                      rows="3"
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      maxLength={255}
                      required={actionType === "reject"}
                      placeholder={
                        actionType === "verify"
                          ? "Optional verification note"
                          : "Enter the reason for rejecting this payment"
                      }
                    />
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={closeAction}
                    disabled={!!actionReference}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className={
                      actionType === "verify"
                        ? "btn btn-success"
                        : "btn btn-danger"
                    }
                    disabled={!!actionReference}
                  >
                    {actionReference
                      ? "Processing..."
                      : actionType === "verify"
                        ? "Confirm Payment"
                        : "Confirm Rejection"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
