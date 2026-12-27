const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

let unauthorizedHandler = null;

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === "function" ? handler : null;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

export async function apiRequest(endpoint, options = {}, token = null) {
  const { skipAuthRedirect = false, headers: extraHeaders, ...fetchOptions } = options;

  const headers = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.detail || "Request failed");
    err.status = res.status;
    err.data = data;

    if (res.status === 401 && token && !skipAuthRedirect && unauthorizedHandler) {
      unauthorizedHandler(err);
    }

    throw err;
  }

  return data;
}
