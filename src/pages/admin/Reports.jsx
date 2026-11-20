
import { useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import { getBooks } from "../../utils/booksStore";
import { getOrders, getUsers } from "../../utils/adminData";
import { money } from "../../utils/storage";
import "../../styles/admin-reports.css";

const GRIEVANCE_STORAGE_KEY = "finlit_grievances";

function loadGrievances() {
  try {
    const data = JSON.parse(
      localStorage.getItem(GRIEVANCE_STORAGE_KEY) || "[]"
    );
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function Row({ label, value, badge }) {
  return (
    <div className="data-row">
      <span className="data-label">{label}</span>
      <span className={badge ? "badge " + badge : "data-value"}>
        {value}
      </span>
    </div>
  );
}

export default function Reports() {
  const [books] = useState(getBooks);
  const [orders, setOrders] = useState(getOrders);
  const [users] = useState(getUsers);
  const [grievances, setGrievances] = useState(loadGrievances);

  // Refresh orders from localStorage
  function refreshOrders() {
    setOrders(getOrders());
  }

  // Refresh grievances from localStorage
  function refreshGrievances() {
    setGrievances(loadGrievances());
  }

  // Count orders by their actual orderStatus field
  const countOrderStatus = (status) => {
    return orders.filter((order) => {
      const orderStatus = String(order.orderStatus || "Pending")
        .trim()
        .toLowerCase();

      return orderStatus === status.toLowerCase();
    }).length;
  };

  const count = (list, key, value) =>
    list.filter((x) => x[key] === value).length;

  const stock = (b) => Number(b.stock) || 0;

  const paidOrders = orders.filter(
    (o) => o.paymentStatus === "Paid"
  );

  const revenue = paidOrders.reduce(
    (sum, o) => sum + (Number(o.total) || 0),
    0
  );

  const averageOrderValue = paidOrders.length
    ? revenue / paidOrders.length
    : 0;

  let booksSold = 0;

  paidOrders.forEach((o) => {
    if (Array.isArray(o.items)) {
      o.items.forEach((i) => {
        booksSold += Number(i.quantity) || 0;
      });
    }
  });

  const customerEmails = new Set();

  users.forEach((u) => {
    if (u.role !== "admin" && u.email) {
      customerEmails.add(
        String(u.email).trim().toLowerCase()
      );
    }
  });

  orders.forEach((o) => {
    const email = o.email || o.userEmail || o.customer?.email;

    if (email) {
      customerEmails.add(
        String(email).trim().toLowerCase()
      );
    }
  });

  return (
    <AdminLayout
      pageClass="page-admin-reports"
      title="Reports"
      subtitle="Review FinLit's overall sales, inventory and customer activity."
    >
      <div className="report-header">
        <div>
          <h2>FinLit Business Report</h2>
          <p>
            Summary of books, orders, revenue, customers and support activity.
          </p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <button
            className="print-btn"
            type="button"
            onClick={refreshOrders}
          >
            <i className="bi bi-arrow-clockwise me-1"></i>
            Refresh Orders
          </button>

          <button
            className="print-btn"
            type="button"
            onClick={refreshGrievances}
          >
            <i className="bi bi-arrow-clockwise me-1"></i>
            Refresh Grievances
          </button>

          <button
            className="print-btn"
            type="button"
            onClick={() => window.print()}
          >
            <i className="bi bi-printer me-1"></i>
            Print Report
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <AdminCard
          icon="bi-book"
          label="Total Books"
          value={books.length}
        />

        <AdminCard
          icon="bi-bag-check"
          label="Total Orders"
          value={orders.length}
        />

        <AdminCard
          icon="bi-cash-stack"
          label="Total Revenue"
          value={money(revenue)}
        />

        <AdminCard
          icon="bi-people"
          label="Customers"
          value={customerEmails.size}
        />
      </div>

      <div className="report-grid">

        {/* ORDER STATUS */}
        <div className="report-card">
          <div className="report-card-header">
            <h3>Order Status</h3>
            <p>Current status of customer orders</p>
          </div>

          <div className="report-body">
            <Row
              label="Pending"
              value={countOrderStatus("Pending")}
            />

            <Row
              label="Processing"
              badge="badge-processing"
              value={countOrderStatus("Processing")}
            />

            <Row
              label="Shipped"
              badge="badge-shipped"
              value={countOrderStatus("Shipped")}
            />

            <Row
              label="Out for Delivery"
              badge="badge-shipped"
              value={countOrderStatus("Out for Delivery")}
            />

            <Row
              label="Delivered"
              badge="badge-delivered"
              value={countOrderStatus("Delivered")}
            />

            <Row
              label="Cancelled"
              value={countOrderStatus("Cancelled")}
            />
          </div>
        </div>

        {/* SALES SUMMARY */}
        <div className="report-card">
          <div className="report-card-header">
            <h3>Sales Summary</h3>
            <p>Financial activity from recorded orders</p>
          </div>

          <div className="report-body">
            <Row
              label="Paid Orders"
              value={paidOrders.length}
            />

            <Row
              label="Pending Payments"
              value={count(orders, "paymentStatus", "Pending")}
            />

            <Row
              label="Books Sold"
              value={booksSold}
            />

            <Row
              label="Average Order Value"
              value={money(Math.round(averageOrderValue))}
            />
          </div>
        </div>

        {/* INVENTORY STATUS */}
        <div className="report-card">
          <div className="report-card-header">
            <h3>Inventory Status</h3>
            <p>Current availability of books</p>
          </div>

          <div className="report-body">
            <Row
              label="Available Stock"
              badge="badge-available"
              value={books.filter((b) => stock(b) > 5).length}
            />

            <Row
              label="Low Stock"
              badge="badge-low"
              value={books.filter(
                (b) => stock(b) >= 1 && stock(b) <= 5
              ).length}
            />

            <Row
              label="Sold Out"
              badge="badge-sold"
              value={books.filter((b) => stock(b) <= 0).length}
            />
          </div>
        </div>

        {/* CUSTOMER GRIEVANCES */}
        <div className="report-card">
          <div className="report-card-header">
            <h3>Customer Grievances</h3>
            <p>Current support and complaint status</p>
          </div>

          <div className="report-body">
            <Row
              label="Total Grievances"
              value={grievances.length}
            />

            <Row
              label="Pending"
              value={count(grievances, "status", "Pending")}
            />

            <Row
              label="In Progress"
              value={count(grievances, "status", "In Progress")}
            />

            <Row
              label="Resolved"
              value={count(grievances, "status", "Resolved")}
            />

            <Row
              label="Rejected"
              value={count(grievances, "status", "Rejected")}
            />
          </div>
        </div>

      </div>
    </AdminLayout>
  );
}
