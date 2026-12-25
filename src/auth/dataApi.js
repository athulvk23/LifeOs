import { apiConfigurationError, apiRequest, isNativeApp } from "./apiBase";

const QUEUE_KEY = "lifeos:syncQueue";
const readQueue = () => { try { const value = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } };
const writeQueue = queue => { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-100))); } catch {} };

const request = async (path, options = {}) => {
  const { queueOnFailure = false, ...fetchOptions } = options;
  const configurationError = apiConfigurationError();
  if (configurationError) throw configurationError;
  const token = isNativeApp() ? localStorage.getItem("lifeos:sessionToken") : "";
  let response;
  try { response = await apiRequest(path, { credentials: "include", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...fetchOptions }); }
  catch (error) {
    if (queueOnFailure) { writeQueue([...readQueue(), { path, options: fetchOptions }]); return { queued: true }; }
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(data.error || "Could not sync LifeOS data."); error.status = response.status; error.updatedAt = data.updatedAt; error.data = data.data; throw error; }
  return data;
};

export async function flushDataSyncQueue() {
  const queue = readQueue();
  if (!queue.length) return;
  const remaining = [];
  for (const item of queue) {
    try { await request(item.path, item.options); } catch { remaining.push(item); }
  }
  writeQueue(remaining);
}

export function clearDataSyncQueue() { try { localStorage.removeItem(QUEUE_KEY); } catch {} }

if (typeof window !== "undefined") window.addEventListener("online", flushDataSyncQueue);

export const dataApi = {
  load: () => request("/api/data"),
  save: (data, baseUpdatedAt) => request("/api/data", { method: "PUT", body: JSON.stringify({ data, baseUpdatedAt }) }),
  list: moduleName => request(`/api/data/${encodeURIComponent(moduleName)}`),
  create: (moduleName, record) => request(`/api/data/${encodeURIComponent(moduleName)}`, { method: "POST", body: JSON.stringify({ record }), queueOnFailure: true }),
  update: (moduleName, id, record) => request(`/api/data/${encodeURIComponent(moduleName)}/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ record }), queueOnFailure: true }),
  remove: (moduleName, id) => request(`/api/data/${encodeURIComponent(moduleName)}/${encodeURIComponent(id)}`, { method: "DELETE", queueOnFailure: true }),
};
