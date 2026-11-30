
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export function getToken() {
  return sessionStorage.getItem("finlitAccessToken");
}

export async function apiRequest(endpoint, options = {}) {
  const token = getToken();

  const isFormData =
    typeof FormData !== "undefined" &&
    options.body instanceof FormData;

  const headers = {
    ...(
      options.body !== undefined &&
      options.body !== null &&
      !isFormData
        ? { "Content-Type": "application/json" }
        : {}
    ),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  // Convert JavaScript objects into valid JSON strings.
  const requestBody =
    options.body &&
    typeof options.body === "object" &&
    !isFormData
      ? JSON.stringify(options.body)
      : options.body;

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      body: requestBody,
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
  } catch {}

  if (!response.ok) {
    const message =
      data.message ||
      data.error?.message ||
      data.error ||
      `Request failed (${response.status}).`;

    throw new Error(
      typeof message === "string"
        ? message
        : "Something went wrong."
    );
  }

  return data;
}
