import { KEYS, read } from "./storage";

const array = (key) => {
  const v = read(key, []);
  return Array.isArray(v) ? v : [];
};

export const getOrders = () => array(KEYS.orders);
export const getUsers = () => array(KEYS.users);
export const getPayments = () => array(KEYS.payments);
export const getGrievances = () => array(KEYS.grievances);

// Same logic as getCustomers() in your old customers.html:
// registered users + anyone who placed an order.
export function getCustomers() {
  const users = getUsers();
  const orders = getOrders();
  const map = new Map();

  users.forEach((user) => {
    if (!user.email || user.role === "admin") return;
    const email = String(user.email).trim().toLowerCase();
    map.set(email, {
      name: user.name || email.split("@")[0],
      email,
      phone: user.phone || "-",
      registeredDate: user.registeredDate || "-",
      orders: 0,
      spending: 0,
    });
  });

  orders.forEach((order) => {
    const email = String(order.email || order.userEmail || "").trim().toLowerCase();
    if (!email) return;
    const orderPhone = order.phone || order.deliveryInfo?.phone;

    if (!map.has(email)) {
      map.set(email, {
        name: order.userName || email.split("@")[0],
        email,
        phone: orderPhone || "-",
        registeredDate: "-",
        orders: 0,
        spending: 0,
      });
    }
    const customer = map.get(email);
    customer.orders += 1;
    if (order.paymentStatus === "Paid") customer.spending += Number(order.total) || 0;
    if ((!customer.phone || customer.phone === "-") && orderPhone) customer.phone = orderPhone;
  });

  return Array.from(map.values());
}

// Payments page: use finlitPayments, or fall back to paid orders.

export function getPaymentRecords() {
  const payments = getPayments();

  if (payments.length) return payments;

  return getOrders().map((o) => ({
    reference: o.paymentReference || "-",
    orderId: o.orderId || "-",
    amount: Number(o.total) || 0,
    method: o.paymentMethod === "COD"
      ? "Cash on Delivery"
      : "QR Payment",
    status: o.paymentStatus || "Pending",
    date: o.createdAt || o.orderDate || "-",
    userName: o.userName || o.customer?.fullName || "Customer",
    email: o.email || o.userEmail || o.customer?.email || "",
  }));
}

