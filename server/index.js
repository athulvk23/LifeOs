import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import Database from "better-sqlite3";
import nodemailer from "nodemailer";

dotenv.config();

export const app = express();
const APP_ORIGIN = process.env.APP_ORIGIN || "http://localhost:5173";
const ALLOWED_ORIGINS = new Set([...APP_ORIGIN.split(",").map(origin => origin.trim()), "http://localhost:5173", "https://localhost", "capacitor://localhost"]);
app.use(cors({ origin: (origin, done) => done(null, !origin || ALLOWED_ORIGINS.has(origin)), credentials: true }));
// Memories carry photos as data URLs, so a full save can be large.
app.use(express.json({ limit: "25mb" }));

const PORT = process.env.ASSISTANT_SERVER_PORT || 3001;
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
export const db = new Database(process.env.AUTH_DB_PATH || "./server/lifeos-auth.db");
db.pragma("journal_mode = WAL");
db.exec(`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS password_resets (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS records (user_id TEXT NOT NULL, module TEXT NOT NULL, record_id TEXT NOT NULL, record_json TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(user_id, module, record_id), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS snapshots (user_id TEXT PRIMARY KEY, data_json TEXT NOT NULL, updated_at TEXT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);`);

const COOKIE = "lifeos_session";
const SESSION_DAYS = 30;
// Set COOKIE_CROSS_SITE=true only when the web app and API live on different sites. Browsers require HTTPS for that.
const COOKIE_FLAGS = process.env.COOKIE_CROSS_SITE === "true" ? "HttpOnly; SameSite=None; Secure" : `HttpOnly; SameSite=Lax${APP_ORIGIN.startsWith("https://") ? "; Secure" : ""}`;
const randomId = () => crypto.randomBytes(18).toString("hex");
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
const passwordHash = password => { const salt = crypto.randomBytes(16).toString("hex"); return `${salt}:${crypto.scryptSync(password, salt, 64).toString("hex")}`; };
const passwordMatches = (password, stored) => { const [salt, expected] = String(stored).split(":"); if (!salt || !expected) return false; const actual = crypto.scryptSync(password, salt, 64).toString("hex"); return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected)); };
const setSession = (res, userId) => { const token = randomId(); const expires = Date.now() + SESSION_DAYS * 86400000; db.prepare("INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)").run(hash(token), userId, expires); res.setHeader("Set-Cookie", `${COOKIE}=${token}; Max-Age=${SESSION_DAYS * 86400}; Path=/; ${COOKIE_FLAGS}`); return token; };
const cookies = request => Object.fromEntries(String(request.headers.cookie || "").split(";").map(part => part.trim().split("=")).filter(pair => pair.length === 2));
const requestToken = request => cookies(request)[COOKIE] || String(request.headers.authorization || "").replace(/^Bearer\s+/i, "");
const currentUser = request => { const token = requestToken(request); if (!token) return null; const session = db.prepare("SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?").get(hash(token), Date.now()); return session ? db.prepare("SELECT id,name,email FROM users WHERE id = ?").get(session.user_id) : null; };
const publicUser = user => ({ id: user.id, name: user.name, email: user.email });
const requireUser = (request, response) => { const user = currentUser(request); if (!user) { response.status(401).json({ error: "Your session has expired. Please sign in again." }); return null; } return user; };

app.post("/api/auth/signup", (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || !email?.trim() || !password || password.length < 8) return res.status(400).json({ error: "Enter a name, valid email, and password with at least 8 characters." });
  try { const user = { id: randomId(), name: name.trim(), email: email.trim().toLowerCase(), password_hash: passwordHash(password), created_at: new Date().toISOString() }; db.prepare("INSERT INTO users (id,name,email,password_hash,created_at) VALUES (?,?,?,?,?)").run(user.id, user.name, user.email, user.password_hash, user.created_at); const token = setSession(res, user.id); res.status(201).json({ user: publicUser(user), token }); }
  catch (error) { console.error("Signup failed:", error); res.status(error.code === "SQLITE_CONSTRAINT_UNIQUE" ? 409 : 500).json({ error: error.code === "SQLITE_CONSTRAINT_UNIQUE" ? "An account with that email already exists." : "Could not create your account." }); }
});
app.post("/api/auth/login", (req, res) => { const email = req.body?.email?.trim().toLowerCase(); const user = email && db.prepare("SELECT * FROM users WHERE email = ?").get(email); if (!user || !passwordMatches(req.body?.password || "", user.password_hash)) return res.status(401).json({ error: "Sign-in failed. Please check your credentials." }); const token = setSession(res, user.id); res.json({ user: publicUser(user), token }); });
app.get("/api/auth/session", (req, res) => { const user = currentUser(req); res.json({ user: user ? publicUser(user) : null }); });
app.post("/api/auth/forgot-password", async (req, res) => {
  const email = req.body?.email?.trim().toLowerCase();
  const user = email && db.prepare("SELECT id,email FROM users WHERE email = ?").get(email);
  if (user) {
    const token = randomId();
    db.prepare("INSERT OR REPLACE INTO password_resets VALUES (?,?,?)").run(hash(token), user.id, Date.now() + 3600000);
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      const transporter = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === "true", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
      const origin = process.env.APP_ORIGIN || "http://localhost:5173";
      await transporter.sendMail({ from: process.env.SMTP_FROM, to: user.email, subject: "Reset your LifeOS password", text: `Reset your password: ${origin}/reset-password?token=${token}` }).catch(error => console.error("Password reset email failed:", error.message));
    } else console.warn("SMTP is not configured; password reset email was not sent.");
  }
  res.json({ message: "If an account exists for that email, reset instructions have been sent." });
});
app.post("/api/auth/reset-password", (req, res) => { const token = req.body?.token; const password = req.body?.password; const reset = token && db.prepare("SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ?").get(hash(token), Date.now()); if (!reset || !password || password.length < 8) return res.status(400).json({ error: "That reset link is invalid or expired." }); db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash(password), reset.user_id); db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(reset.user_id); db.prepare("DELETE FROM sessions WHERE user_id = ?").run(reset.user_id); res.json({ ok: true }); });
app.post("/api/auth/logout", (req, res) => { const token = requestToken(req); if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash(token)); res.setHeader("Set-Cookie", `${COOKIE}=; Max-Age=0; Path=/; ${COOKIE_FLAGS}`); res.json({ ok: true }); });
app.patch("/api/auth/profile", (req, res) => { const user = requireUser(req, res); if (!user) return; const name = req.body?.name?.trim(); if (!name) return res.status(400).json({ error: "Name cannot be empty." }); db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name, user.id); res.json({ user: { ...user, name } }); });
app.delete("/api/auth/account", (req, res) => { const user = requireUser(req, res); if (!user) return; db.prepare("DELETE FROM users WHERE id = ?").run(user.id); res.setHeader("Set-Cookie", `${COOKIE}=; Max-Age=0; Path=/; ${COOKIE_FLAGS}`); res.json({ ok: true }); });

// Each account has one snapshot holding the whole app state. The `records` table is
// only read, for accounts that synced before snapshots existed.
const loadData = userId => {
  const snapshot = db.prepare("SELECT data_json,updated_at FROM snapshots WHERE user_id = ?").get(userId);
  if (snapshot) return { data: JSON.parse(snapshot.data_json), updatedAt: snapshot.updated_at };
  const records = db.prepare("SELECT module,record_json FROM records WHERE user_id = ?").all(userId);
  if (!records.length) return { data: null, updatedAt: null };
  const data = {};
  records.forEach(item => { (data[item.module] ||= []).push(JSON.parse(item.record_json)); });
  return { data, updatedAt: null };
};
const saveData = (userId, data, updatedAt = new Date().toISOString()) => {
  db.prepare("INSERT OR REPLACE INTO snapshots VALUES (?,?,?)").run(userId, JSON.stringify(data), updatedAt);
  return updatedAt;
};
const changeModule = (userId, name, change) => {
  const loaded = loadData(userId);
  const data = loaded.data || {};
  data[name] = change(Array.isArray(data[name]) ? data[name] : []);
  // Keep the version: the same device saves its full state right after, and that is not a conflict.
  saveData(userId, data, loaded.updatedAt || undefined);
};
const upsert = record => list => list.some(item => String(item?.id) === String(record.id)) ? list.map(item => String(item?.id) === String(record.id) ? record : item) : [...list, record];

app.get("/api/data", (req, res) => { const user = requireUser(req, res); if (!user) return; res.json(loadData(user.id)); });
app.put("/api/data", (req, res) => { const user = requireUser(req, res); if (!user) return; const data = req.body?.data; if (!data || typeof data !== "object" || Array.isArray(data)) return res.status(400).json({ error: "Invalid LifeOS data." }); const current = loadData(user.id); if (req.body.baseUpdatedAt !== undefined && current.updatedAt && current.updatedAt !== req.body.baseUpdatedAt) return res.status(409).json({ error: "Another device saved newer data.", ...current }); res.json({ updatedAt: saveData(user.id, data) }); });
app.get("/api/data/:module", (req, res) => { const user = requireUser(req, res); if (!user) return; const records = loadData(user.id).data?.[req.params.module]; res.json({ records: Array.isArray(records) ? records : [] }); });
app.post("/api/data/:module", (req, res) => { const user = requireUser(req, res); if (!user) return; const record = req.body?.record; if (!record?.id) return res.status(400).json({ error: "Record id is required." }); changeModule(user.id, req.params.module, upsert(record)); res.status(201).json({ record }); });
app.patch("/api/data/:module/:id", (req, res) => { const user = requireUser(req, res); if (!user) return; const record = req.body?.record; if (!record?.id) return res.status(400).json({ error: "Record id is required." }); changeModule(user.id, req.params.module, upsert(record)); res.json({ record }); });
app.delete("/api/data/:module/:id", (req, res) => { const user = requireUser(req, res); if (!user) return; changeModule(user.id, req.params.module, list => list.filter(item => String(item?.id) !== req.params.id)); res.json({ ok: true }); });

if (!API_KEY) {
  console.warn(
    "\n⚠️  GEMINI_API_KEY is not set. Create a .env file with:\n" +
    "    GEMINI_API_KEY=your-key-here\n" +
    "Get a key at https://console.cloud.google.com/apis/credentials\n" +
    "The Assistant will not work until this is set.\n"
  );
}

function toGeminiContents(messages) {
  const idToName = {};
  const contents = [];

  for (const msg of messages) {
    const isBlockArray = Array.isArray(msg.content);

    if (!isBlockArray) {
      contents.push({ role: msg.role === "assistant" ? "model" : "user", parts: [{ text: msg.content }] });
      continue;
    }

    const hasToolResult = msg.content.some(block => block.type === "tool_result");
    const parts = [];

    for (const block of msg.content) {
      if (block.type === "text") {
        parts.push({ text: block.text });
      } else if (block.type === "tool_use") {
        idToName[block.id] = block.name;
        parts.push({ functionCall: { name: block.name, args: block.input } });
      } else if (block.type === "tool_result") {
        const name = idToName[block.tool_use_id] || "unknown_tool";
        parts.push({ functionResponse: { name, response: { result: block.content } } });
      }
    }

    contents.push({ role: hasToolResult ? "function" : (msg.role === "assistant" ? "model" : "user"), parts });
  }

  return contents;
}

function toGeminiTools(tools) {
  if (!tools || tools.length === 0) return undefined;
  return [{ functionDeclarations: tools.map(t => ({ name: t.name, description: t.description, parameters: t.input_schema })) }];
}

function fromGeminiResponse(data) {
  const candidate = data.candidates && data.candidates[0];
  if (!candidate) {
    return { content: [{ type: "text", text: "Sorry, I didn't get a usable response." }], stop_reason: "end_turn" };
  }

  const parts = candidate.content?.parts || [];
  let callIdx = 0;

  const content = parts.map(part => {
    if (part.functionCall) {
      callIdx += 1;
      return {
        type: "tool_use",
        id: `call_${Date.now()}_${callIdx}`,
        name: part.functionCall.name,
        input: part.functionCall.args || {},
      };
    }

    const text = typeof part.text === "string"
      ? part.text
      : typeof part.content === "string"
        ? part.content
        : typeof part.output_text === "string"
          ? part.output_text
          : "";

    return { type: "text", text };
  });

  if (content.length === 0 && typeof candidate.content === "string") {
    return { content: [{ type: "text", text: candidate.content }], stop_reason: "end_turn" };
  }

  if (content.length === 0 && typeof candidate.output_text === "string") {
    return { content: [{ type: "text", text: candidate.output_text }], stop_reason: "end_turn" };
  }

  const hasToolCall = content.some(c => c.type === "tool_use");
  return { content, stop_reason: hasToolCall ? "tool_use" : "end_turn" };
}

app.post("/api/assistant", async (req, res) => {
  if (!requireUser(req, res)) return;
  if (!API_KEY) {
    return res.status(500).json({ error: "Server is missing GEMINI_API_KEY. Add it to .env and restart the server." });
  }

  const { messages, system, tools } = req.body || {};
  if (!Array.isArray(messages)) {
    return res.status(400).json({ error: "Request body must include a `messages` array." });
  }

  try {
    const geminiBody = {
      contents: toGeminiContents(messages),
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      ...(toGeminiTools(tools) ? { tools: toGeminiTools(tools) } : {}),
    };

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(geminiBody),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      console.error("Gemini API error:", data);
      return res.status(response.status).json(data);
    }

    return res.json(fromGeminiResponse(data));
  } catch (err) {
    console.error("Assistant proxy error:", err);
    res.status(500).json({ error: "Failed to reach Gemini API." });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true, keyConfigured: !!API_KEY, model: MODEL }));

// Serve the built web app when it exists, so `npm run build && npm start` is a full deployment.
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
if (fs.existsSync(path.join(DIST, "index.html"))) {
  app.use(express.static(DIST));
  app.use((req, res, next) => req.method === "GET" && !req.path.startsWith("/api/") ? res.sendFile("index.html", { root: DIST }) : next());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(PORT, () => console.log(`LifeOS backend running at http://localhost:${PORT}`));
}
