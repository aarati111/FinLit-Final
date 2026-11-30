import {
  createContext,
  useContext,
  useState,
} from "react";
import { apiRequest } from "../services/api";

const AuthContext = createContext(null);

const TOKEN_KEY = "finlitAccessToken";
const USER_KEY = "finlitSessionUser";

function readSessionUser() {
  try {
    const savedUser = sessionStorage.getItem(USER_KEY);
    return savedUser ? JSON.parse(savedUser) : null;
  } catch {
    return null;
  }
}

function saveSession(token, user) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSessionUser);

  const isLoggedIn = !!user;
  const isAdmin = user?.role === "admin";

  // Customer login
  async function login(email, password) {
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
    });

    if (!result.token || !result.user) {
      throw new Error("The server returned an invalid login response.");
    }

    saveSession(result.token, result.user);
    setUser(result.user);

    return true;
  }

  // Admin login
  async function adminLogin({ email, password }) {
    const result = await apiRequest("/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
    });

    if (!result.token || !result.user) {
      throw new Error("The server returned an invalid admin login response.");
    }

    saveSession(result.token, result.user);
    setUser(result.user);

    return true;
  }

  // Validate the current session with the backend
  async function refreshUser() {
    const token = sessionStorage.getItem(TOKEN_KEY);

    if (!token) {
      setUser(null);
      return null;
    }

    try {
      const result = await apiRequest("/auth/me");

      if (!result.user) {
        throw new Error("Invalid session.");
      }

      sessionStorage.setItem(USER_KEY, JSON.stringify(result.user));
      setUser(result.user);

      return result.user;
    } catch (error) {
      clearSession();
      setUser(null);
      throw error;
    }
  }

  // Customer logout
  async function logout() {
    try {
      if (sessionStorage.getItem(TOKEN_KEY)) {
        await apiRequest("/auth/logout", {
          method: "POST",
        });
      }
    } catch (error) {
      console.error("Logout request failed:", error.message);
    } finally {
      clearSession();
      setUser(null);
    }
  }

  // Admin logout
  async function adminLogout() {
    await logout();
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn,
        isAdmin,
        token: sessionStorage.getItem(TOKEN_KEY),
        login,
        adminLogin,
        logout,
        adminLogout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);