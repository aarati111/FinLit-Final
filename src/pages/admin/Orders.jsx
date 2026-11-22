
import { useEffect, useState } from "react";
import { KEYS, read, write, money } from "../../utils/storage";
import "../../styles/orders.css";

export default function Orders() {
  const [orders, setOrders] = useState(() => read(KEYS.orders, []));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    write(KEYS.orders, orders);
  }, [orders]);

  const updateOrder = (orderId, field, value) => {
    setOrders((previousOrders) =>
      previousOrders.map((order) =>
        order.orderId === orderId
          ? { ...order, [field]: value }
          : order
      )
    );
  };

  const filteredOrders = orders.filter((order) => {
    const customerName =
      order.customer?.fullName || order.userName || "";
    const customerEmail =
      order.customer?.email || order.email || order.userEmail || "";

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

  const totalOrders = orders.length;

  const totalRevenue = orders
    .filter((order) => order.paymentStatus === "Paid")
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  const pendingOrders = orders.filter(
    (order) => order.orderStatus === "Pending"
  ).length;

  const deliveredOrders = orders.filter(
    (order) => order.orderStatus === "Delivered"
  ).length;

  return (
  <div className="orders-page container-fluid py-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap mb-4">
        <div>
          <h2 className="fw-bold">Order Management</h2>
          <p className="text-muted mb-0">
            Manage customer orders, payments, and delivery status.
          </p>
        </div>
      </div>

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
              <p className="text-muted mb-1">Pending Orders</p>
              <h3 className="fw-bold text-warning">{pendingOrders}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card shadow-sm border-0 h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Delivered Orders</p>
              <h3 className="fw-bold text-success">{deliveredOrders}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card shadow-sm border-0 h-100">
            <div className="card-body">
              <p className="text-muted mb-1">Paid Revenue</p>
              <h3 className="fw-bold">{money(totalRevenue)}</h3>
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
                  <th>Payment Status</th>
                  <th>Order Status</th>
                  <th>Order Date</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-4 text-muted">
                      No orders found.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const customerName =
                      order.customer?.fullName ||
                      order.userName ||
                      "Unknown Customer";

                    const customerEmail =
                      order.customer?.email ||
                      order.email ||
                      order.userEmail ||
                      "";

                    const items = order.items || [];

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
                          {items.map((item, index) => (
                            <div key={item.id || index}>
                              {item.name} × {item.quantity}
                            </div>
                          ))}
                        </td>

                        <td className="fw-semibold">
                          {money(order.total)}
                        </td>

                        <td>{order.paymentMethod || "N/A"}</td>

                        <td>
                          <select
                            className="form-select form-select-sm"
                            value={order.paymentStatus || "Pending"}
                            onChange={(e) =>
                              updateOrder(
                                order.orderId,
                                "paymentStatus",
                                e.target.value
                              )
                            }
                          >
                            <option value="Pending">Pending</option>
                            <option value="Pending Verification">
                              Pending Verification
                            </option>
                            <option value="Pending - Cash on Delivery">
                              Pending - Cash on Delivery
                            </option>
                            <option value="Paid">Paid</option>
                            <option value="Failed">Failed</option>
                            <option value="Refunded">Refunded</option>
                          </select>
                        </td>

                        <td>
                          <select
                            className="form-select form-select-sm"
                            value={order.orderStatus || "Pending"}
                            onChange={(e) =>
                              updateOrder(
                                order.orderId,
                                "orderStatus",
                                e.target.value
                              )
                            }
                          >
                            <option value="Pending">Pending</option>
                            <option value="Processing">Processing</option>
                            <option value="Shipped">Shipped</option>
                            <option value="Out for Delivery">
                              Out for Delivery
                            </option>
                            <option value="Delivered">Delivered</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        </td>

                        <td>
                          {order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString()
                            : order.orderDate
                              ? new Date(order.orderDate).toLocaleDateString()
                              : "N/A"}
                        </td>

                        <td>
  <input
    type="text"
    className="form-control form-control-sm"
    placeholder="Tracking ID"
    value={order.trackingId || ""}
    onChange={(e) =>
      updateOrder(order.orderId, "trackingId", e.target.value)
    }
  />
</td>
<td>
  <input
    type="text"
    className="form-control form-control-sm"
    placeholder="Delivery note"
    value={order.deliveryNote || ""}
    onChange={(e) =>
      updateOrder(order.orderId, "deliveryNote", e.target.value)
    }
  />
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
