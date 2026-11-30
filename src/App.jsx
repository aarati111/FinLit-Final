import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { CustomerRoute, AdminRoute } from "./components/ProtectedRoute";

// ---- Customer pages
import Home from "./pages/customer/Home";
import Register from "./pages/customer/Register";
import Login from "./pages/customer/Login";
import ForgotPassword from "./pages/customer/ForgotPassword";
import Books from "./pages/customer/Books";
import CustomerOrders from "./pages/customer/Orders";
import BookDetails from "./pages/customer/BookDetails";
import Cart from "./pages/customer/Cart";
import Checkout from "./pages/customer/Checkout";
import OrderConfirmation from "./pages/customer/OrderConfirmation";
import Grievances from "./pages/customer/Grievances";

// ---- Admin pages
import AdminLogin from "./pages/admin/AdminLogin";
import Dashboard from "./pages/admin/Dashboard";
import Customers from "./pages/admin/Customers";
import Payments from "./pages/admin/Payments";
import AdminBooks from "./pages/admin/AdminBooks";
import Orders from "./pages/admin/Orders";
import Reports from "./pages/admin/Reports";
import AdminGrievances from "./pages/admin/AdminGrievances";

// Placeholder for pages that are not converted yet.
const Soon = ({ name }) => <div className="container py-5">{name} - not converted yet</div>;

export default function App() {
  return (
    <BrowserRouter basename="/kartnepal">
      <AuthProvider>
        <CartProvider>
          <Routes>
            {/* ---------- Customer ---------- */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
     <Route path="/my-orders" element={<CustomerOrders />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/learn" element={<Soon name="Learn (information)" />} />
            <Route path="/books" element={<Books />} />
            <Route path="/books/:id" element={<BookDetails />} />
            <Route
  path="/cart"
  element={
    <CustomerRoute>
      <Cart />
    </CustomerRoute>
  }
/>
           <Route
  path="/checkout"
  element={
    <CustomerRoute>
      <Checkout />
    </CustomerRoute>
  }
/>
            <Route path="/payment" element={<CustomerRoute><Soon name="Payment" /></CustomerRoute>} />
            <Route
  path="/receipt"
  element={
    <CustomerRoute>
      <OrderConfirmation />
    </CustomerRoute>
  }
/>
            <Route path="/orders" element={<CustomerRoute><Soon name="My orders" /></CustomerRoute>} />
            <Route path="/order-tracking" element={<CustomerRoute><Soon name="Order tracking" /></CustomerRoute>} />
           <Route
  path="/grievances"
  element={
    <CustomerRoute>
      <Grievances />
    </CustomerRoute>
  }
/>

            {/* ---------- Admin ---------- */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/dashboard" element={<AdminRoute><Dashboard /></AdminRoute>} />
            <Route path="/admin/customers" element={<AdminRoute><Customers /></AdminRoute>} />
            <Route path="/admin/payments" element={<AdminRoute><Payments /></AdminRoute>} />
            <Route path="/admin/reports" element={<AdminRoute><Reports /></AdminRoute>} />
            {/* Files still needed from you: */}
           <Route
  path="/admin/orders"
  element={
    <AdminRoute>
      <Orders />
    </AdminRoute>
  }
/>
           <Route
  path="/admin/books"
  element={
    <AdminRoute>
      <AdminBooks />
    </AdminRoute>
  }
/>
           <Route
  path="/admin/grievances"
  element={
    <AdminRoute>
      <AdminGrievances />
    </AdminRoute>
  }
/>
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
