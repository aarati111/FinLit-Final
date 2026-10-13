// One place for every localStorage key your original pages used.
export const KEYS = {
  loggedIn: "finlitLoggedIn",
  userName: "finlitUserName",
  userEmail: "finlitUserEmail",
  userPhone: "finlitUserPhone",
  redirect: "finlitRedirect",
  cart: "finlitCart",
  books: "finlitBooks",
  orders: "finlitOrders",
  payments: "finlitPayments",
  currentOrderId: "finlitCurrentOrderId",
  adminLoggedIn: "finlitAdminLoggedIn",
  userRole: "finlitUserRole",
  users: "finlitUsers",
  grievances: "finlitGrievances",
};

export function read(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const readString = (key) => localStorage.getItem(key);
export const writeString = (key, value) => localStorage.setItem(key, value);
export const remove = (key) => localStorage.removeItem(key);

export const money = (amount) => "Rs." + Number(amount || 0).toLocaleString();
