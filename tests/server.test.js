// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.AUTH_DB_PATH = ":memory:";
process.env.GEMINI_API_KEY = "";
process.env.APP_ORIGIN = "http://localhost:5173";

let server;
let base;
let db;

beforeAll(async () => {
  const module = await import("../server/index.js");
  db = module.db;
  server = module.app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => new Promise(resolve => server.close(resolve)));

const call = async (path, { method = "GET", body, cookie, headers = {} } = {}) => {
  const response = await fetch(base + path, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, headers: response.headers, json: await response.json().catch(() => null) };
};

const signup = async email => {
  const result = await call("/api/auth/signup", { method: "POST", body: { name: "Test", email, password: "Password1" } });
  return { ...result, setCookie: result.headers.get("set-cookie"), cookie: result.headers.get("set-cookie").split(";")[0] };
};

describe("sessions", () => {
  it("sets a cookie browsers accept over plain http, and restores the session", async () => {
    const account = await signup("cookie@example.com");
    expect(account.status).toBe(201);
    // Browsers drop SameSite=None cookies that are not also Secure.
    expect(account.setCookie).toContain("SameSite=Lax");
    expect(account.setCookie).toContain("HttpOnly");
    const session = await call("/api/auth/session", { cookie: account.cookie });
    expect(session.json.user.email).toBe("cookie@example.com");
  });

  it("revokes a bearer-token session on logout", async () => {
    const { json } = await signup("bearer@example.com");
    const headers = { Authorization: `Bearer ${json.token}` };
    await call("/api/auth/logout", { method: "POST", headers });
    expect((await call("/api/auth/session", { headers })).json.user).toBeNull();
  });

  it("signs out existing sessions when the password is reset", async () => {
    const account = await signup("reset@example.com");
    const { createHash } = await import("node:crypto");
    db.prepare("INSERT INTO password_resets VALUES (?,?,?)").run(createHash("sha256").update("tok").digest("hex"), account.json.user.id, Date.now() + 60000);
    expect((await call("/api/auth/reset-password", { method: "POST", body: { token: "tok", password: "NewPassword1" } })).status).toBe(200);
    expect((await call("/api/auth/session", { cookie: account.cookie })).json.user).toBeNull();
    expect((await call("/api/auth/login", { method: "POST", body: { email: "reset@example.com", password: "NewPassword1" } })).status).toBe(200);
  });

  it("rejects bad passwords and duplicate accounts", async () => {
    await signup("dupe@example.com");
    expect((await call("/api/auth/signup", { method: "POST", body: { name: "x", email: "dupe@example.com", password: "Password1" } })).status).toBe(409);
    expect((await call("/api/auth/login", { method: "POST", body: { email: "dupe@example.com", password: "nope" } })).status).toBe(401);
  });

  it("only allows known origins to make credentialed requests", async () => {
    expect((await call("/api/health", { headers: { Origin: "https://evil.example" } })).headers.get("access-control-allow-origin")).toBeNull();
    expect((await call("/api/health", { headers: { Origin: "http://localhost:5173" } })).headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
  });
});

describe("data sync", () => {
  it("reports null for an account that has never synced", async () => {
    const { cookie } = await signup("fresh@example.com");
    expect((await call("/api/data", { cookie })).json.data).toBeNull();
  });

  it("round-trips everything, including settings and items without ids", async () => {
    const { cookie } = await signup("sync@example.com");
    const data = { tasks: [{ id: "t1", title: "A" }], vitals: { caloriesGoal: 2200 }, waterLog: { "2026-09-03": 750 }, dashboardOrder: ["score", "tasks"], defaultDashboardLayout: null };
    expect((await call("/api/data", { method: "PUT", cookie, body: { data } })).status).toBe(200);
    expect((await call("/api/data", { cookie })).json.data).toEqual(data);
  });

  it("refuses to overwrite newer data from another device", async () => {
    const { cookie } = await signup("conflict@example.com");
    const save = (data, baseUpdatedAt) => call("/api/data", { method: "PUT", cookie, body: { data, baseUpdatedAt } });
    const first = await save({ tasks: [] }, null);
    await call("/api/data/tasks", { method: "POST", cookie, body: { record: { id: "t1" } } });
    const second = await save({ tasks: [{ id: "t1" }] }, first.json.updatedAt);
    expect(second.status).toBe(200);
    await new Promise(resolve => setTimeout(resolve, 5));
    await save({ tasks: [{ id: "t1" }, { id: "t2" }] }, second.json.updatedAt);
    const stale = await save({ tasks: [] }, second.json.updatedAt);
    expect(stale.status).toBe(409);
    expect(stale.json.data.tasks).toHaveLength(2);
    expect((await call("/api/data", { cookie })).json.data.tasks).toHaveLength(2);
  });

  it("applies single-record changes to the saved data", async () => {
    const { cookie } = await signup("record@example.com");
    await call("/api/data", { method: "PUT", cookie, body: { data: { tasks: [], transactions: [] } } });
    await call("/api/data/tasks", { method: "POST", cookie, body: { record: { id: "t1", title: "A" } } });
    await call("/api/data/transactions", { method: "POST", cookie, body: { record: { id: "x1", amount: 5 } } });
    await call("/api/data/tasks/t1", { method: "PATCH", cookie, body: { record: { id: "t1", title: "B" } } });
    expect((await call("/api/data", { cookie })).json.data).toEqual({ tasks: [{ id: "t1", title: "B" }], transactions: [{ id: "x1", amount: 5 }] });
    await call("/api/data/tasks/t1", { method: "DELETE", cookie });
    expect((await call("/api/data/tasks", { cookie })).json.records).toEqual([]);
  });

  it("keeps accounts separate and requires sign-in", async () => {
    const a = await signup("a@example.com");
    const b = await signup("b@example.com");
    await call("/api/data", { method: "PUT", cookie: a.cookie, body: { data: { tasks: [{ id: "secret" }] } } });
    expect((await call("/api/data", { cookie: b.cookie })).json.data).toBeNull();
    expect((await call("/api/data")).status).toBe(401);
  });

  it("does not let signed-out callers use the AI key", async () => {
    expect((await call("/api/assistant", { method: "POST", body: { messages: [] } })).status).toBe(401);
  });
});
