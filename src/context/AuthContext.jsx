import { createContext, useContext, useState } from "react";
import { KEYS, readString, writeString, remove } from "../utils/storage";

const AuthContext = createContext(null);

// Same three-part check your old admin pages ran in checkAdmin().
const readIsAdmin = () =>
  readString(KEYS.loggedIn) === "true" &&
  readString(KEYS.userRole) === "admin" &&
  readString(KEYS.adminLoggedIn) === "true";

const readUser = () =>
  readString(KEYS.loggedIn) === "true"
    ? { name: readString(KEYS.userName) || "User", email: readString(KEYS.userEmail) || "" }
    : null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [isAdmin, setIsAdmin] = useState(readIsAdmin);

  // ---------- Customer ----------
  // Frontend demo login (same behaviour as your login.html): any email + password works.
  function login(email) {
    writeString(KEYS.loggedIn, "true");
    writeString(KEYS.userEmail, email);
    if (!readString(KEYS.userName)) writeString(KEYS.userName, email.split("@")[0]);
    setUser({ name: readString(KEYS.userName), email });
  }

  function logout() {
    [KEYS.loggedIn, KEYS.userName, KEYS.userEmail, KEYS.userPhone, KEYS.userRole, KEYS.adminLoggedIn].forEach(remove);
    setUser(null);
    setIsAdmin(false);
  }

  // ---------- Admin ----------
  // Admin login is a normal session with role "admin" plus the admin flag,
  // exactly the three keys your admin pages check.
  function adminLogin({ name, email }) {
    writeString(KEYS.loggedIn, "true");
    writeString(KEYS.userRole, "admin");
    writeString(KEYS.adminLoggedIn, "true");
    writeString(KEYS.userName, name);
    writeString(KEYS.userEmail, email);
    setUser({ name, email });
    setIsAdmin(true);
  }

  function adminLogout() {
    [KEYS.loggedIn, KEYS.userRole, KEYS.adminLoggedIn, KEYS.userName, KEYS.userEmail].forEach(remove);
    setUser(null);
    setIsAdmin(false);
  }

  return (
    <AuthContext.Provider
      value={{ user, isLoggedIn: !!user, isAdmin, login, logout, adminLogin, adminLogout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
