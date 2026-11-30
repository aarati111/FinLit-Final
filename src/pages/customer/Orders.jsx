
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { apiRequest } from "../../services/api";
import { money } from "../../utils/storage";
import "../../styles/orders.css";

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      try {
        setLoading(true);
        setError("");

        const result = await apiRequest("/orders");

        if (active) {
          setOrders(Array.isArray(result.orders) ? result.orders : []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load your orders.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadOrders();

    return () => {
      active = false;
    };
  }, []);

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "Date unavailable"
      : parsed.toLocaleDateString();
  };

  const getStatusClass = (status) => {
    const value = String(status || "Pending").toLowerCase();

    if (value.includes("deliver")) return "success";
    if (value.includes("cancel") || value.includes("fail")) return "danger";
    if (value.includes("paid")) return "success";
    if (value.includes("pending")) return "warning";
    if (value.includes("ship")) return "info";

    return "primary";
  };

  return (
    <div className="customer-orders-page">
      <Navbar />

      <section className="container py-5">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
          <div>
            <h2 className="fw-bold mb-2">My Orders</h2>
            <p className="text-muted mb-0">
              View your purchases and track your orders.
            </p>
          </div>

          <Link to="/books" className="btn btn-outline-primary">
            <i className="bi bi-arrow-left me-2"></i>
            Continue Shopping
          </Link>
        </div>

        {loading && (
          <div className="text-center py-5">
            <div className="spinner-border text-primary"></div>
            <p className="text-muted mt-3">Loading your orders...</p>
          </div>
        )}

        {!loading && error && (
          <div className="alert alert-danger">
            <i className="bi bi-exclamation-circle me-2"></i>
            {error}
            <button
              className="btn btn-sm btn-outline-danger ms-3"
              onClick={() => window.location.reload()}
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="text-center py-5 bg-white rounded-4 shadow-sm">
            <i
              className="bi bi-bag-x"
              style={{ fontSize: 55, color: "#9b8bc9" }}
            ></i>

            <h4 className="mt-3">No Orders Yet</h4>

            <p className="text-muted">
              You haven't placed any orders yet. Start exploring our books!
            </p>

            <Link to="/books" className="btn btn-primary">
              Browse Books
            </Link>
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <>
            <div className="row g-3 mb-4">
              <div className="col-md-4">
                <div className="card border-0 shadow-sm h-100">
                  <div className="card-body">
                    <p className="text-muted mb-1">Total Orders</p>
                    <h3 className="fw-bold mb-0">{orders.length}</h3>
                  </div>
                </div>
              </div>

              <div className="col-md-4">
                <div className="card border-0 shadow-sm h-100">
                  <div className="card-body">
                    <p className="text-muted mb-1">Delivered Orders</p>
                    <h3 className="fw-bold text-success mb-0">
                      {orders.filter(
                        (order) => order.orderStatus === "Delivered"
                      ).length}
                    </h3>
                  </div>
                </div>
              </div>

              <div className="col-md-4">
                <div className="card border-0 shadow-sm h-100">
                  <div className="card-body">
                    <p className="text-muted mb-1">Pending Orders</p>
                    <h3 className="fw-bold text-warning mb-0">
                      {orders.filter(
                        (order) => order.orderStatus === "Pending"
                      ).length}
                    </h3>
                  </div>
                </div>
              </div>
            </div>

            <div className="d-flex flex-column gap-3">
              {orders.map((order, index) => (
                <div
                  className="card border-0 shadow-sm rounded-4"
                  key={order.orderId || index}
                >
                  <div className="card-body p-4">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
                      <div>
                        <h5 className="fw-bold mb-1">
                          Order #{order.orderId}
                        </h5>

                        <small className="text-muted">
                          <i className="bi bi-calendar3 me-1"></i>
                          {formatDate(order.createdAt || order.orderDate)}
                        </small>
                      </div>

                      <span
                        className={`badge text-bg-${getStatusClass(
                          order.orderStatus
                        )}`}
                      >
                        {order.orderStatus || "Pending"}
                      </span>
                    </div>

                    <hr />

                    <h6 className="fw-semibold mb-3">Books Ordered</h6>

                    {(order.items || []).map((item, itemIndex) => (
                      <div
                        className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"
                        key={item.id || itemIndex}
                      >
                        <div>
                          <div className="fw-semibold">{item.name}</div>
                          <small className="text-muted">
                            Quantity: {item.quantity}
                          </small>
                        </div>

                        <strong>
                          {money(
                            Number(item.price || 0) *
                            Number(item.quantity || 0)
                          )}
                        </strong>
                      </div>
                    ))}

                    <hr />

                    <div className="d-flex justify-content-between mb-2">
                      <span className="text-muted">Payment Method</span>
                      <strong>
                        {order.paymentMethod === "COD"
                          ? "Cash on Delivery"
                          : order.paymentMethod === "QR"
                            ? "QR Payment"
                            : order.paymentMethod || "N/A"}
                      </strong>
                    </div>

                    <div className="d-flex justify-content-between mb-2">
                      <span className="text-muted">Payment Status</span>
                      <span
                        className={`badge text-bg-${getStatusClass(
                          order.paymentStatus
                        )}`}
                      >
                        {order.paymentStatus || "Pending"}
                      </span>
                    </div>

                    <div className="d-flex justify-content-between align-items-center mt-3 pt-2">
                      <span className="fw-semibold">Total Amount</span>
                      <h5 className="fw-bold mb-0" style={{ color: "#6d3df5" }}>
                        {money(order.total)}
                      </h5>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <Footer variant="simple" />
    </div>
  );
}
