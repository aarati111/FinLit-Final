import { useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import { getBooks } from "../../utils/booksStore";
import { getOrders } from "../../utils/adminData";
import { money } from "../../utils/storage";
import "../../styles/admin-dashboard.css";

const STATUSES = [
  ["Processing", "Processing"],
  ["Shipped", "Shipped"],
  ["Out for Delivery", "Out for Delivery"],
  ["Delivered", "Delivered"],
];

export default function Dashboard() {
  const [books] = useState(getBooks);
  const [orders] = useState(getOrders);

  const revenue = orders.reduce(
    (total, o) =>
      o.paymentStatus === "Paid" || o.paymentMethod === "QR Payment"
        ? total + Number(o.total)
        : total,
    0
  );

  const lowStockBooks = books.filter((b) => Number(b.stock) <= 5);
  const lowStockList = [...lowStockBooks].sort((a, b) => Number(a.stock) - Number(b.stock)).slice(0, 6);
  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.orderDate) - new Date(a.orderDate))
    .slice(0, 5);

  return (
    <AdminLayout
      pageClass="page-admin-dashboard"
      title="Dashboard"
      subtitle="Welcome back. Here's your store overview."
    >
      <div className="stats-grid">
        <AdminCard top icon="bi-book" label="Total Books" value={books.length} />
        <AdminCard top icon="bi-bag-check" label="Total Orders" value={orders.length} />
        <AdminCard top icon="bi-cash-stack" label="Total Revenue" value={money(revenue)} />
        <AdminCard top icon="bi-exclamation-triangle" label="Low Stock Books" value={lowStockBooks.length} />
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-header">
            <h3>Recent Orders</h3>
            <Link to="/admin/orders" className="view-link">View All</Link>
          </div>
          <div>
            {!orders.length ? (
              <div className="empty-small">
                <i className="bi bi-bag-x" style={{ fontSize: 28 }}></i>
                <br /><br />
                No orders have been placed yet.
              </div>
            ) : (
              recentOrders.map((order) => (
                <div className="order-row" key={order.orderId}>
                  <div>
                    <div className="order-id">{order.orderId}</div>
                    <div className="customer-name">{order.userName || "-"}</div>
                  </div>
                  <div className="customer-name">{order.orderDate || "-"}</div>
                  <div className="amount">{money(order.total)}</div>
                  <div><span className="status">{order.orderStatus || "Processing"}</span></div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header"><h3>Quick Actions</h3></div>
          <div className="quick-actions">
            <Link to="/admin/books" className="quick-action">
              <i className="bi bi-plus-circle"></i><span>Add Book</span>
            </Link>
            <Link to="/admin/orders" className="quick-action">
              <i className="bi bi-bag-plus"></i><span>Manage Orders</span>
            </Link>
            <Link to="/admin/customers" className="quick-action">
              <i className="bi bi-person-plus"></i><span>Customers</span>
            </Link>
            <Link to="/admin/reports" className="quick-action">
              <i className="bi bi-file-earmark-bar-graph"></i><span>View Reports</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-header">
            <h3>Low Stock Alert</h3>
            <Link to="/admin/books" className="view-link">Manage Books</Link>
          </div>
          <div>
            {!lowStockList.length ? (
              <div className="empty-small">
                <i className="bi bi-check-circle" style={{ fontSize: 28 }}></i>
                <br /><br />
                No low-stock books.
              </div>
            ) : (
              lowStockList.map((book) => {
                const stock = Number(book.stock);
                return (
                  <div className="stock-item" key={book.id}>
                    <div className="stock-name">{book.name}</div>
                    <span className={"stock-count" + (stock === 0 ? " sold-out" : "")}>
                      {stock === 0 ? "Sold Out" : stock + " left"}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header"><h3>Order Status</h3></div>
          <div className="status-grid">
            {STATUSES.map(([value, label]) => (
              <div className="status-box" key={value}>
                <div className="status-number">
                  {orders.filter((o) => o.orderStatus === value).length}
                </div>
                <div className="status-text">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
