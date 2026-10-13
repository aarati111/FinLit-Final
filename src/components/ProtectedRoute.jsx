import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { KEYS, writeString } from "../utils/storage";

// Replaces the "if not logged in -> alert -> login.html" block that was
// copy-pasted at the top of cart / checkout / orders / etc.
export function CustomerRoute({ children }) {
  const { isLoggedIn } = useAuth();
  const location = useLocation();
  if (!isLoggedIn) {
    writeString(KEYS.redirect, location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  return children;
}

// Replaces checkAdmin() from every admin page.
export function AdminRoute({ children }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/admin/login" replace state={{ denied: true }} />;
  return children;
}
