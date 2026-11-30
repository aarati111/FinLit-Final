const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export function getToken() {
  return sessionStorage.getItem("finlitAccessToken");
}

export async function apiRequest(endpoint, options = {}) {
  const token = getToken();

  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "Cannot connect to the FinLit server. Make sure the backend is running."
    );
  }

  let data = {};

  try {
    data = await response.json();
  } catch {
    // Some responses may not contain JSON.
  }

  if (!response.ok) {
    const message =
      data.message ||
      data.error?.message ||
      data.error ||
      `Request failed (${response.status}).`;

    throw new Error(
      typeof message === "string" ? message : "Something went wrong."
    );
  }

  return data;
}