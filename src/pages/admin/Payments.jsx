import { useMemo, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import { getPaymentRecords } from "../../utils/adminData";
import { money } from "../../utils/storage";
import "../../styles/admin-payments.css";

const STATUS_CLASS = { Paid: "status-paid", Failed: "status-failed" };

export default function Payments() {
  const [payments] = useState(getPaymentRecords);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const paid = payments.filter((p) => p.status === "Paid");
  const pending = payments.filter((p) => p.status === "Pending");
  const revenue = paid.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments
      .filter((p) => {
        const status = p.status || "Pending";
        const matchesSearch =
          String(p.reference || "").toLowerCase().includes(q) ||
          String(p.orderId || "").toLowerCase().includes(q) ||
          String(p.userName || "").toLowerCase().includes(q) ||
          String(p.email || "").toLowerCase().includes(q);
        return matchesSearch && (statusFilter === "All" || status === statusFilter);
      })
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [payments, search, statusFilter]);

  return (
    <AdminLayout
      pageClass="page-admin-payments"
      title="Payments"
      subtitle="Monitor customer payments and transaction records."
    >
      <div className="stats-grid">
        <AdminCard icon="bi-credit-card" label="Total Payments" value={payments.length} />
        <AdminCard icon="bi-check-circle" label="Successful Payments" value={paid.length} />
        <AdminCard icon="bi-cash-stack" label="Total Revenue" value={money(revenue)} />
        <AdminCard icon="bi-hourglass-split" label="Pending Payments" value={pending.length} />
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
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h2>Payment Transactions</h2>
          <span className="payment-count">
            {filtered.length + (filtered.length === 1 ? " payment" : " payments")}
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
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {!filtered.length ? (
                <tr>
                  <td colSpan="7">
                    <div className="empty-state">
                      <i className="bi bi-credit-card-2-front"></i>
                      <strong>No payment records found</strong>
                      <div>Payment transactions will appear here after customers complete checkout.</div>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((p, i) => {
                  const status = p.status || "Pending";
                  return (
                    <tr key={(p.reference || "") + (p.orderId || "") + i}>
                      <td><span className="reference">{p.reference || "-"}</span></td>
                      <td><span className="order-id">{p.orderId || "-"}</span></td>
                      <td>
                        <div className="customer-name">{p.userName || "Customer"}</div>
                        <div className="customer-email">{p.email || "-"}</div>
                      </td>
                      <td><span className="amount">{money(p.amount)}</span></td>
                      <td><span className="method-badge">{p.method || "QR Payment"}</span></td>
                      <td>
                        <span className={"status-badge " + (STATUS_CLASS[status] || "status-pending")}>
                          {status}
                        </span>
                      </td>
                      <td>{p.date || "-"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
