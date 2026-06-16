import { API_BASE_URL, AUTH_KEY, getStoredAuth } from "./auth.js";

function emitToast(message, type = "info") {
  window.dispatchEvent(new CustomEvent("edutrack:toast", { detail: { message, type } }));
  if (typeof window.showToast === "function") {
    window.showToast(message, type);
  }
}

export async function apiCall(endpoint, method = "GET", body = null) {
  const auth = getStoredAuth();
  if (!auth.token) {
    window.location.href = "login.html";
    return null;
  }

  const options = {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${auth.token}`,
    },
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, options);
  } catch {
    emitToast("Could not reach the API server", "error");
    throw new Error("Could not reach the API server");
  }

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json().catch(() => ({}))
    : await response.text();

  if (response.status === 401) {
    localStorage.removeItem(AUTH_KEY);
    window.location.href = "login.html";
    return null;
  }

  if (response.status === 403) {
    emitToast("Access denied", "error");
    throw new Error("Access denied");
  }

  if (!response.ok) {
    const detail = typeof payload === "string" ? payload : payload.detail;
    throw new Error(detail || "Request failed");
  }

  return payload;
}

export const get = (endpoint) => apiCall(endpoint);
export const post = (endpoint, body) => apiCall(endpoint, "POST", body);
export const put = (endpoint, body) => apiCall(endpoint, "PUT", body);
export const del = (endpoint) => apiCall(endpoint, "DELETE");

