
import { createContext, useContext, useState } from "react";
import { KEYS, read } from "../utils/storage";

const AuthContext = createContext(null);

// Authentication is stored separately in each browser tab.
// sessionStorage survives refreshes but is isolated between tabs.

const readSession = (key) => sessionStorage.getItem(key);

const writeSession = (key, value) => {
  sessionStorage.setItem(key, value);
};

const removeSession = (key) => {
  sessionStorage.removeItem(key);
};

// Check admin session
const readIsAdmin = () =>
  readSession(KEYS.loggedIn) === "true" &&
  readSession(KEYS.userRole) === "admin" &&
  readSession(KEYS.adminLoggedIn) === "true";

// Read current tab's logged-in user
const readUser = () =>
  readSession(KEYS.loggedIn) === "true"
    ? {
        name: readSession(KEYS.userName) || "User",
        email: readSession(KEYS.userEmail) || "",
      }
    : null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [isAdmin, setIsAdmin] = useState(readIsAdmin);

  // Customer login
  function login(email) {
    const normalizedEmail = email.trim().toLowerCase();
    const users = read(KEYS.users, []);

    const customer = users.find(
      (item) =>
        item.email?.toLowerCase() === normalizedEmail &&
        item.role === "customer"
    );

    if (!customer) {
      return false;
    }

    // Clear any previous admin session in this tab
    removeSession(KEYS.userRole);
    removeSession(KEYS.adminLoggedIn);

    const name = customer.fullName || customer.name || "Customer";

    writeSession(KEYS.loggedIn, "true");
    writeSession(KEYS.userEmail, normalizedEmail);
    writeSession(KEYS.userName, name);

    if (customer.phone) {
      writeSession(KEYS.userPhone, customer.phone);
    } else {
      removeSession(KEYS.userPhone);
    }

    setUser({
      name,
      email: normalizedEmail,
    });

    setIsAdmin(false);

    return true;
  }

  // Admin login
  function adminLogin({ name, email }) {
    writeSession(KEYS.loggedIn, "true");
    writeSession(KEYS.userRole, "admin");
    writeSession(KEYS.adminLoggedIn, "true");
    writeSession(KEYS.userName, name);
    writeSession(KEYS.userEmail, email);

    setUser({ name, email });
    setIsAdmin(true);
  }

  // Customer logout
  function logout() {
    [
      KEYS.loggedIn,
      KEYS.userName,
      KEYS.userEmail,
      KEYS.userPhone,
      KEYS.userRole,
      KEYS.adminLoggedIn,
    ].forEach(removeSession);

    setUser(null);
    setIsAdmin(false);
  }

  // Admin logout
  function adminLogout() {
    [
      KEYS.loggedIn,
      KEYS.userRole,
      KEYS.adminLoggedIn,
      KEYS.userName,
      KEYS.userEmail,
    ].forEach(removeSession);

    setUser(null);
    setIsAdmin(false);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn: !!user,
        isAdmin,
        login,
        logout,
        adminLogin,
        adminLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
