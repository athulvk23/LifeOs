import { CapacitorHttp } from "@capacitor/core";

const configuredBase = String(import.meta.env.VITE_API_URL || "").trim();
export const isNativeApp = () => Boolean(window.Capacitor?.isNativePlatform?.() || window.location.protocol === "capacitor:" || window.location.protocol === "ionic:");
// A loopback address in VITE_API_URL is for a USB-connected phone. In a browser it would be a
// different site from the page, so the session cookie would not be sent; use the page's own origin.
const isLoopback = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configuredBase);
export const apiUrl = path => `${isLoopback && !isNativeApp() ? "" : configuredBase.replace(/\/$/, "")}${path}`;
// The web app relies on the HTTP-only cookie; only native builds keep a token.
export const sessionHeaders = () => { const token = isNativeApp() ? localStorage.getItem("lifeos:sessionToken") : ""; return token ? { Authorization: `Bearer ${token}` } : {}; };
export const apiConfigurationError = () => isNativeApp() && !configuredBase ? new Error("This Android build has no API server configured. Set VITE_API_URL to your HTTPS LifeOS backend and rebuild.") : null;
export const apiRequest = async (path, options = {}) => {
	if (!isNativeApp()) return fetch(apiUrl(path), options);
	const headers = options.headers || {};
	const data = options.body ? JSON.parse(options.body) : undefined;
	const result = await CapacitorHttp.request({ url: apiUrl(path), method: options.method || "GET", headers, data });
	return { ok: result.status >= 200 && result.status < 300, status: result.status, json: async () => result.data };
};
