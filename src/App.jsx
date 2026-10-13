import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { CustomerRoute, AdminRoute } from "./components/ProtectedRoute";

// ---- Customer pages
import Home from "./pages/customer/Home";
import Login from "./pages/customer/Login";
import Books from "./pages/customer/Books";
import BookDetails from "./pages/customer/BookDetails";

// ---- Admin pages
import AdminLogin from "./pages/admin/AdminLogin";
import Dashboard from "./pages/admin/Dashboard";
import Customers from "./pages/admin/Customers";
import Payments from "./pages/admin/Payments";
import Reports from "./pages/admin/Reports";

// Placeholder for pages that are not converted yet.
const Soon = ({ name }) => <div className="container py-5">{name} - not converted yet</div>;

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Routes>
            {/* ---------- Customer ---------- */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Soon name="Register" />} />
            <Route path="/learn" element={<Soon name="Learn (information)" />} />
            <Route path="/books" element={<Books />} />
            <Route path="/books/:id" element={<BookDetails />} />
            <Route path="/cart" element={<CustomerRoute><Soon name="Cart" /></CustomerRoute>} />
            <Route path="/checkout" element={<CustomerRoute><Soon name="Checkout" /></CustomerRoute>} />
            <Route path="/payment" element={<CustomerRoute><Soon name="Payment" /></CustomerRoute>} />
            <Route path="/receipt" element={<CustomerRoute><Soon name="Receipt" /></CustomerRoute>} />
            <Route path="/orders" element={<CustomerRoute><Soon name="My orders" /></CustomerRoute>} />
            <Route path="/order-tracking" element={<CustomerRoute><Soon name="Order tracking" /></CustomerRoute>} />
            <Route path="/grievances" element={<CustomerRoute><Soon name="Grievances" /></CustomerRoute>} />

            {/* ---------- Admin ---------- */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/dashboard" element={<AdminRoute><Dashboard /></AdminRoute>} />
            <Route path="/admin/customers" element={<AdminRoute><Customers /></AdminRoute>} />
            <Route path="/admin/payments" element={<AdminRoute><Payments /></AdminRoute>} />
            <Route path="/admin/reports" element={<AdminRoute><Reports /></AdminRoute>} />
            {/* Files still needed from you: */}
            <Route path="/admin/orders" element={<AdminRoute><Soon name="Admin orders (file needed)" /></AdminRoute>} />
            <Route path="/admin/books" element={<AdminRoute><Soon name="Admin books (file needed)" /></AdminRoute>} />
            <Route path="/admin/grievances" element={<AdminRoute><Soon name="Admin grievances (file needed)" /></AdminRoute>} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
