import { apiConfigurationError, apiRequest, isNativeApp } from "./apiBase";

const request = async (path, options = {}) => {
  const configurationError = apiConfigurationError();
  if (configurationError) throw configurationError;
  const token = isNativeApp() ? localStorage.getItem("lifeos:sessionToken") : "";
  let response;
  try {
    response = await apiRequest(path, { credentials: "include", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }, ...options });
  } catch {
    throw new Error("Unable to connect. Please check your internet connection and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  if (data.token && isNativeApp()) localStorage.setItem("lifeos:sessionToken", data.token);
  return data;
};

export const authApi = {
  session: () => request("/api/auth/session"),
  signup: (body) => request("/api/auth/signup", { method: "POST", body: JSON.stringify(body) }),
  login: (body) => request("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  forgotPassword: (email) => request("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (body) => request("/api/auth/reset-password", { method: "POST", body: JSON.stringify(body) }),
  logout: async () => { const token = localStorage.getItem("lifeos:sessionToken"); const result = await request("/api/auth/logout", { method: "POST", ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}) }); localStorage.removeItem("lifeos:sessionToken"); return result; },
  updateProfile: (body) => request("/api/auth/profile", { method: "PATCH", body: JSON.stringify(body) }),
  deleteAccount: () => request("/api/auth/account", { method: "DELETE", body: JSON.stringify({ confirm: "DELETE MY ACCOUNT" }) }),
};
