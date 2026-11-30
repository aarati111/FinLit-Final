
import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";
import { money } from "../../utils/storage";
import "../../styles/orders.css";

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  // Load orders directly from the backend database.
  const loadOrders = async () => {
    try {
      setError("");

      const response = await apiRequest("/admin/orders");

      setOrders(
        Array.isArray(response.orders)
          ? response.orders
          : Array.isArray(response.data?.orders)
            ? response.data.orders
            : []
      );
    } catch (err) {
      setError(err.message || "Unable to load orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  // Update delivery status.
  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      setUpdatingOrderId(orderId);
      setError("");

      await apiRequest(
        `/admin/orders/${encodeURIComponent(orderId)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: newStatus }),
        }
      );

      await loadOrders();
    } catch (err) {
      setError(err.message || "Unable to update order status.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Search and filter.
  const filteredOrders = orders.filter((order) => {
    const customerName = String(
      order.delivery?.fullName ||
      order.customer?.fullName ||
      order.userName ||
      ""
    );

    const customerEmail = String(
      order.email ||
      order.customer?.email ||
      order.userEmail ||
      ""
    );

    const searchText = search.toLowerCase();

    const matchesSearch =
      String(order.orderId || "").toLowerCase().includes(searchText) ||
      customerName.toLowerCase().includes(searchText) ||
      customerEmail.toLowerCase().includes(searchText);

    const matchesStatus =
      statusFilter === "All" ||
      order.orderStatus === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Summary calculations.
  const totalOrders = orders.length;

  const totalRevenue = orders
    .filter((order) => order.paymentStatus === "Paid")
    .reduce(
      (sum, order) => sum + Number(order.total || 0),
      0
    );

  const pendingOrders = orders.filter(
    (order) =>
      order.orderStatus === "Pending" ||
      order.orderStatus === "Processing"
  ).length;

  const deliveredOrders = orders.filter(
    (order) => order.orderStatus === "Delivered"
  ).length;

  return (
    <div className="orders-page container-fluid py-4">

      {/* Page Header */}
      <div className="d-flex justify-content-between align-items-center flex-wrap mb-4">
        <div>
          <h2 className="fw-bold">Order Management</h2>
          <p className="text-muted mb-0">
            Manage customer orders, payments, and delivery status.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={loadOrders}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh Orders
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="row g-3 mb-4">

        <div className="col-md-3">
          <div className="card shadow-sm border-0 h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Total Orders</p>
              <h3 className="fw-bold">{totalOrders}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card shadow-sm border-0 h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Pending / Processing</p>
              <h3 className="fw-bold text-warning">
                {pendingOrders}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card shadow-sm border-0 h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Delivered Orders</p>
              <h3 className="fw-bold text-success">
                {deliveredOrders}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card shadow-sm border-0 h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Paid Revenue</p>
              <h3 className="fw-bold">
                {money(totalRevenue)}
              </h3>
            </div>
          </div>
        </div>

      </div>

      {/* Search and Filter */}
      <div className="card shadow-sm border-0 mb-4">
        <div className="card-body">
          <div className="row g-3">

            <div className="col-md-8">
              <input
                type="text"
                className="form-control"
                placeholder="Search by Order ID, customer name, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="col-md-4">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Order Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Processing">Processing</option>
                <option value="Shipped">Shipped</option>
                <option value="Out for Delivery">Out for Delivery</option>
                <option value="Delivered">Delivered</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="card shadow-sm border-0">
        <div className="card-body">

          <div className="table-responsive">
            <table className="table table-hover align-middle">

              <thead className="table-light">
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Books</th>
                  <th>Total</th>
                  <th>Payment Method</th>
                  <th>Transaction ID</th>
                  <th>Payment Status</th>
                  <th>Order Status</th>
                  <th>Order Date</th>
                </tr>
              </thead>

              <tbody>

                {loading ? (
                  <tr>
                    <td colSpan="9" className="text-center py-4">
                      <div
                        className="spinner-border spinner-border-sm text-primary me-2"
                        role="status"
                      ></div>
                      Loading orders...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-4 text-muted">
                      No orders found.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {

                    const customerName =
                      order.delivery?.fullName ||
                      order.customer?.fullName ||
                      order.userName ||
                      "Unknown Customer";

                    const customerEmail =
                      order.email ||
                      order.customer?.email ||
                      order.userEmail ||
                      "";

                    const items = order.items || [];

                    const bookCount =
                      order.itemCount ??
                      items.reduce(
                        (sum, item) =>
                          sum + Number(item.quantity || 0),
                        0
                      );

                    const orderDate =
                      order.orderDate || order.createdAt;

                    // Transaction ID comes directly from the backend.
                    const transactionId =
                      order.payment?.transactionId || "";

                    const isQRPayment =
                      order.paymentMethod === "QR Payment";

                    return (
                      <tr key={order.orderId}>

                        <td className="fw-semibold">
                          {order.orderId}
                        </td>

                        <td>
                          <div className="fw-semibold">
                            {customerName}
                          </div>

                          <small className="text-muted">
                            {customerEmail}
                          </small>
                        </td>

                        <td>
                          {items.length > 0 ? (
                            items.map((item, index) => (
                              <div key={item.bookId || item.id || index}>
                                {item.name} × {item.quantity}
                              </div>
                            ))
                          ) : (
                            <span>{bookCount} book(s)</span>
                          )}
                        </td>

                        <td className="fw-semibold">
                          {money(order.total)}
                        </td>

                        <td>
                          {order.paymentMethod || "N/A"}
                        </td>

                        {/* Transaction ID */}
                        <td>
                          {transactionId ? (
                            <span
                              className="text-success fw-semibold"
                              title={transactionId}
                              style={{
                                whiteSpace: "nowrap",
                              }}
                            >
                              {transactionId}
                            </span>
                          ) : (
                            <span className="text-muted">
                              {isQRPayment
                                ? "Not submitted"
                                : "N/A"}
                            </span>
                          )}
                        </td>

                        {/* Payment Status */}
                        <td>
                          <span
                            className={`badge ${
                              order.paymentStatus === "Paid"
                                ? "bg-success"
                                : order.paymentStatus === "Failed"
                                  ? "bg-danger"
                                  : "bg-warning text-dark"
                            }`}
                          >
                            {order.paymentStatus || "Pending"}
                          </span>
                        </td>

                        {/* Delivery Status */}
                        <td>
                          <select
                            className="form-select form-select-sm"
                            value={order.orderStatus || "Processing"}
                            disabled={
                              updatingOrderId === order.orderId
                            }
                            onChange={(e) =>
                              updateOrderStatus(
                                order.orderId,
                                e.target.value
                              )
                            }
                          >
                            <option value="Processing">
                              Processing
                            </option>

                            <option value="Shipped">
                              Shipped
                            </option>

                            <option value="Out for Delivery">
                              Out for Delivery
                            </option>

                            <option value="Delivered">
                              Delivered
                            </option>

                            <option value="Cancelled">
                              Cancelled
                            </option>
                          </select>

                          {updatingOrderId === order.orderId && (
                            <small className="text-muted">
                              Updating...
                            </small>
                          )}
                        </td>

                        {/* Order Date */}
                        <td>
                          {orderDate
                            ? new Date(orderDate).toLocaleDateString()
                            : "N/A"}
                        </td>

                      </tr>
                    );
                  })
                )}

              </tbody>
            </table>
          </div>

        </div>
      </div>

    </div>
  );
}
