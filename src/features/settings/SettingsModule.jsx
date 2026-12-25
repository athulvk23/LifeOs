import React, { useState, useEffect, useMemo } from "react"; import { uid, todayStr, fmtDate, fmtMoney, fmtTime12, daysAgoArr, TRANSACTION_CATEGORIES, MEMORY_CATEGORIES, MOODS, PRESET_FOODS, LEARNING_CATEGORIES, goalCountdown, nowTimeStr } from "../../shared/appSupport"; import { normalizeNutritionEntry, normalizeLearningItem, normalizeTransaction } from "../../shared/models/lifeosData"; import { T, GRAD, gradId, glow, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal, Ring } from "../../shared/ui/primitives"; import * as Icons from "lucide-react"; const { Plus, X, Trash2, Edit3, Archive, ArchiveRestore, Star, GripVertical, Download, Upload, Settings2, RotateCcw, Cloud, CloudRain, CloudSnow, Sun, MapPin, Check, Search, Calendar, Cake, Gift, Phone, Users, Lock, AlertTriangle, Utensils, Coffee, Cookie, Droplet, Timer, Play, Pause, Circle, CheckCircle2, BookOpen, GraduationCap, Flame, Target, Wallet, Dumbbell, Award, Link2, Tag, AlignLeft, ListChecks, Paperclip, SlidersHorizontal, Hourglass, Trophy, Ruler, Heart, Lightbulb, Percent, Bike, Car, Camera, Video, Plane, Send, Navigation, Route, Bell, BellRing, BellOff, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, Filter, Repeat, Minus, MoreHorizontal } = Icons; import { LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, ReferenceLine } from "recharts";
import { authApi } from "../../auth/authApi";
/* ================= INTEGRATIONS (Strava / Samsung Health) ================= */

function parseWorkoutCSV(csvText, source) {
  const lines = csvText.split(/\r?\n/).filter(l => l.trim().length);
  if (lines.length < 2) return [];
  const splitRow = (row) => row.match(/(".*?"|[^,]+)(?=,|$)/g)?.map(c => c.replace(/^"|"$/g, "").trim()) || [];
  const header = splitRow(lines[0]).map(h => h.toLowerCase());

  const findCol = (keywords) => header.findIndex(h => keywords.some(k => h.includes(k)));
  const dateIdx = findCol(["date", "start_time", "create_time", "start time"]);
  const typeIdx = findCol(["type", "activity", "workout", "title", "name", "exercise"]);
  const durationIdx = findCol(["duration", "elapsed", "time"]);
  const calIdx = findCol(["calorie", "kcal", "energy"]);

  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitRow(lines[i]);
    if (!cols.length) continue;
    const rawDate = dateIdx >= 0 ? cols[dateIdx] : "";
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const date = parsedDate && !isNaN(parsedDate) ? parsedDate.toISOString().slice(0, 10) : todayStr();
    const type = (typeIdx >= 0 ? cols[typeIdx] : source) || source;
    let durationRaw = durationIdx >= 0 ? parseFloat(cols[durationIdx]) : 0;
    let duration = durationRaw > 0 ? (durationRaw > 600 ? Math.round(durationRaw / 60) : Math.round(durationRaw)) : 0;
    const calories = calIdx >= 0 ? Math.round(parseFloat(cols[calIdx]) || 0) : 0;
    if (duration > 0) out.push({ id: uid(), date, type, duration, calories });
  }
  return out;
}

function IntegrationCard({ name, color, description, connected, onToggle, onFile, accept, importHint }) {
  return (
    <Panel style={{ padding: 18 }}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center font-bold" style={{ background: color + "22", color }}>
            {name[0]}
          </div>
          <div>
            <div style={{ color: T.text, fontFamily: "Fraunces, serif", fontSize: 17 }}>{name}</div>
            <div style={{ color: T.muted, fontSize: 12 }}>{description}</div>
          </div>
        </div>
        <span
          className="text-xs font-semibold px-2 py-1 rounded-full"
          style={{ background: connected ? T.teal + "22" : T.surface2, color: connected ? T.teal : T.muted }}
        >
          {connected ? "Connected" : "Not connected"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-4">
        <PrimaryBtn color={connected ? T.surface2 : color} style={connected ? { color: T.text, border: `1px solid ${T.line}` } : {}} onClick={onToggle}>
          {connected ? "Disconnect" : `Connect ${name}`}
        </PrimaryBtn>
        <label
          className="px-4 py-2 rounded-xl font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
          style={{ background: T.surface2, color: T.text, border: `1px solid ${T.line}`, fontFamily: "Inter, sans-serif" }}
        >
          <Upload size={16} /> Import CSV
          <input type="file" accept={accept} onChange={onFile} style={{ display: "none" }} />
        </label>
      </div>
      <p style={{ color: T.muted, fontSize: 11.5, marginTop: 10, lineHeight: 1.5 }}>{importHint}</p>
    </Panel>
  );
}

function IntegrationsPanel({ integrations, setIntegrations, workouts, setWorkouts }) {
  const [status, setStatus] = useState({ strava: "", samsungHealth: "" });

  const toggleConnection = (key) => {
    setIntegrations({ ...integrations, [key]: { connected: !integrations[key]?.connected } });
  };

  const handleImport = (key, source) => (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const imported = parseWorkoutCSV(reader.result, source);
      if (imported.length === 0) {
        setStatus(s => ({ ...s, [key]: "No workouts found in that file — check it's an activity export CSV." }));
        return;
      }
      setWorkouts([...imported, ...workouts]);
      setStatus(s => ({ ...s, [key]: `Imported ${imported.length} workout${imported.length === 1 ? "" : "s"} from ${source}.` }));
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-3">
      <p style={{ color: T.muted, fontSize: 12.5, lineHeight: 1.6 }}>
        LifeOS runs entirely in your browser with no backend, so live account sync (OAuth) isn't available yet —
        "Connect" just marks the integration active here. What works today is CSV import: export your activity
        history from Strava and drop the file in below to pull it straight into your activity log.
      </p>
      <IntegrationCard
        name="Strava" color={T.coral}
        description="Runs, rides, and other GPS activities"
        connected={!!integrations.strava?.connected}
        onToggle={() => toggleConnection("strava")}
        onFile={handleImport("strava", "Strava")}
        accept=".csv"
        importHint="In Strava: Settings → My Account → Download or Delete Your Account → Request Export. Import the activities.csv from the archive."
      />
      {status.strava && <div style={{ color: T.teal, fontSize: 12, paddingLeft: 4 }}>{status.strava}</div>}

      <IntegrationCard
        name="Samsung Health" color={T.violet}
        description="Steps, sleep, and exercise sessions from Galaxy Watch or phone"
        connected={!!integrations.samsungHealth?.connected}
        onToggle={() => toggleConnection("samsungHealth")}
        onFile={handleImport("samsungHealth", "Samsung Health")}
        accept=".csv"
        importHint="In the Samsung Health app: Profile icon → Settings → Download personal data. Unzip the archive and import the exercise CSV (e.g. com.samsung.health.exercise.*.csv) to add sessions here."
      />
      {status.samsungHealth && <div style={{ color: T.teal, fontSize: 12, paddingLeft: 4 }}>{status.samsungHealth}</div>}
    </div>
  );
}

function DangerZonePanel({ onClearAll }) {
  const [showClear, setShowClear] = useState(false);
  const [clearPw, setClearPw] = useState("");
  const [clearError, setClearError] = useState("");

  const submitClear = () => {
    if (clearPw !== "CLEAR LOCAL DATA") {
      setClearError("Type CLEAR LOCAL DATA to confirm.");
      return;
    }
    onClearAll();
  };

  return (
    <Panel style={{ padding: 18, borderColor: T.coral + "44" }}>
      <div className="flex items-center gap-2 mb-1">
        <AlertTriangle size={16} color={T.coral} />
        <Eyebrow color={T.coral}>Danger zone</Eyebrow>
      </div>
      <p style={{ color: T.muted, fontSize: 13, marginBottom: 14 }}>
        Clearing your data permanently erases every habit, goal, transaction, workout, task, and journal entry stored in this browser. This can't be undone — export a backup first if you're not sure.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => { setShowClear(true); setClearPw(""); setClearError(""); }}
          className="px-4 py-2 rounded-xl font-semibold text-sm flex items-center gap-2"
          style={{ background: T.coral + "18", color: T.coral, border: `1px solid ${T.coral}44` }}
        >
          <Trash2 size={16} /> Clear all data
        </button>
      </div>

      {showClear && (
        <Modal title="Clear all data" onClose={() => setShowClear(false)}>
          <div className="space-y-3">
            <div className="flex items-start gap-2 p-3 rounded-lg" style={{ background: T.coral + "14" }}>
              <AlertTriangle size={16} color={T.coral} style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ color: T.text, fontSize: 13 }}>This permanently erases everything in LifeOS on this device. There's no undo.</span>
            </div>
            <div>
              <Eyebrow>Type CLEAR LOCAL DATA to confirm</Eyebrow>
              <Input
                autoFocus
                value={clearPw}
                onChange={(e) => { setClearPw(e.target.value); setClearError(""); }}
                onKeyDown={(e) => e.key === "Enter" && submitClear()}
                placeholder="CLEAR LOCAL DATA"
              />
              {clearError && <div style={{ color: T.coral, fontSize: 12.5, marginTop: 6 }}>{clearError}</div>}
            </div>
            <PrimaryBtn color={T.coral} onClick={submitClear} style={{ width: "100%", justifyContent: "center" }}>
              Permanently clear all data
            </PrimaryBtn>
          </div>
        </Modal>
      )}

    </Panel>
  );
}

/* ================= LEARNING module ================= */

function AccountPanel({ user, onDeleteAccount, onLogout }) {
  const [name, setName] = useState(user?.name || "");
  const [status, setStatus] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const saveProfile = async () => { setBusy(true); setStatus(""); try { await authApi.updateProfile({ name }); setStatus("Profile updated."); } catch (error) { setStatus(error.message); } finally { setBusy(false); } };
  return <div><Eyebrow color={T.muted}>Account</Eyebrow><Panel style={{ padding: 18 }}><div className="grid sm:grid-cols-2 gap-4"><div><Eyebrow>Name</Eyebrow><Input value={name} onChange={e => setName(e.target.value)} /></div><div><Eyebrow>Email</Eyebrow><Input value={user?.email || ""} disabled /></div></div><div className="flex flex-wrap items-center gap-3 mt-4"><PrimaryBtn onClick={saveProfile} disabled={busy}>{busy ? "Saving…" : "Save profile"}</PrimaryBtn><button onClick={onLogout} className="text-sm font-semibold" style={{ color: T.coral }}>Log out</button>{status && <span className="text-xs" style={{ color: status === "Profile updated." ? T.teal : T.coral }}>{status}</span>}</div><div className="mt-5 pt-4" style={{ borderTop: `1px solid ${T.line}` }}><Eyebrow>Account actions</Eyebrow><button onClick={() => { setDeleteOpen(true); setConfirmation(""); }} className="mt-2 text-sm font-semibold" style={{ color: T.coral }}>Delete account</button></div></Panel>{deleteOpen && <Modal title="Delete account" onClose={() => setDeleteOpen(false)}><div className="space-y-3"><p className="text-sm" style={{ color: T.muted }}>This permanently deletes your account and cannot be undone. Type DELETE MY ACCOUNT to continue.</p><Input autoFocus value={confirmation} onChange={e => setConfirmation(e.target.value)} placeholder="DELETE MY ACCOUNT" /><PrimaryBtn color={T.coral} disabled={confirmation !== "DELETE MY ACCOUNT"} onClick={async () => { setBusy(true); await onDeleteAccount(); setBusy(false); }} style={{ width: "100%", justifyContent: "center" }}>{busy ? "Deleting…" : "Permanently delete account"}</PrimaryBtn></div></Modal>}</div>;
}

export function SettingsModule({ allData, applyImport, integrations, setIntegrations, workouts, setWorkouts, resetAllAppData, vitals, setVitals, user, onDeleteAccount, onLogout, onReplayOnboarding }) {
  const [importError, setImportError] = useState("");
  const [importedOk, setImportedOk] = useState(false);
  const [importLoading, setImportLoading] = useState(false);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(allData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lifeos-backup-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImportError(""); setImportedOk(false);
    setImportLoading(true);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        applyImport(parsed);
        setImportedOk(true);
      } catch (err) {
        setImportError(err.message || "Could not read that file — make sure it's a LifeOS backup JSON.");
      } finally {
        setImportLoading(false);
      }
    };
    reader.onerror = () => { setImportLoading(false); setImportError("Could not read that backup file."); };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-4">
      <div>
        <Eyebrow color={T.muted}>System</Eyebrow>
        <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Settings</h2>
      </div>

      <div>
        <Eyebrow color={T.muted}>Preferences</Eyebrow>
        <Panel style={{ padding: 18 }}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label style={{ display: "block", fontSize: 12, color: T.muted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Theme</label>
              <Select value={vitals.theme || "dark"} onChange={e => setVitals({...vitals, theme: e.target.value})}>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
                <option value="auto">Auto</option>
              </Select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, color: T.muted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Unit System</label>
              <Select value={vitals.unitSystem || "metric"} onChange={e => setVitals({...vitals, unitSystem: e.target.value})}>
                <option value="metric">Metric</option>
                <option value="imperial">Imperial</option>
              </Select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, color: T.muted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Calories</label>
              <Select value={vitals.calorieUnit || "kcal"} onChange={e => setVitals({...vitals, calorieUnit: e.target.value})}>
                <option value="kcal">kcal</option>
                <option value="kJ">kJ</option>
              </Select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, color: T.muted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Water</label>
              <Select value={vitals.waterUnit || "ml"} onChange={e => setVitals({...vitals, waterUnit: e.target.value})}>
                <option value="ml">ml</option>
                <option value="liters">Liters</option>
                <option value="cups">Cups</option>
              </Select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, color: T.muted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Weight</label>
              <Select value={vitals.weightUnit || "kg"} onChange={e => setVitals({...vitals, weightUnit: e.target.value})}>
                <option value="kg">kg</option>
                <option value="lbs">lbs</option>
              </Select>
            </div>
          </div>
        </Panel>
      </div>

      <AccountPanel user={user} onDeleteAccount={onDeleteAccount} onLogout={onLogout} />

      <Panel style={{ padding: 18 }}>
        <div className="flex items-center justify-between gap-3"><div><Eyebrow>Help & tutorials</Eyebrow><p style={{ color: T.muted, fontSize: 13, marginTop: 6 }}>Revisit the LifeOS introduction and its core workflows.</p></div><button type="button" onClick={onReplayOnboarding} className="px-3 py-2 rounded-lg text-sm font-semibold" style={{ color: T.brass, border: `1px solid ${T.brass}55`, background: `${T.brass}12` }}>Replay introduction</button></div>
      </Panel>

      <div>
        <IntegrationsPanel integrations={integrations} setIntegrations={setIntegrations} workouts={workouts} setWorkouts={setWorkouts} />
      </div>

      <DangerZonePanel onClearAll={resetAllAppData} />

      <div>
        <Eyebrow color={T.muted}>Backup</Eyebrow>
      </div>
      <Panel style={{ padding: 18 }}>
        <Eyebrow>Backup your data</Eyebrow>
        <p style={{ color: T.muted, fontSize: 13, marginBottom: 12 }}>
          Download everything — habits, goals, transactions, workouts, tasks, and journal entries — as a single JSON file.
        </p>
        <PrimaryBtn onClick={exportData}><Download size={16} /> Export backup</PrimaryBtn>
      </Panel>

      <Panel style={{ padding: 18 }}>
        <Eyebrow>Restore from backup</Eyebrow>
        <p style={{ color: T.muted, fontSize: 13, marginBottom: 12 }}>
          Importing replaces your current data with the contents of the backup file.
        </p>
        <label
          className="px-4 py-2 rounded-xl font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
          style={{ background: T.surface2, color: T.text, border: `1px solid ${T.line}`, fontFamily: "Inter, sans-serif" }}
        >
          <Upload size={16} /> {importLoading ? "Restoring…" : "Choose file"}
          <input type="file" accept="application/json" onChange={handleFile} style={{ display: "none" }} />
        </label>
        {importedOk && <div style={{ color: T.teal, fontSize: 13, marginTop: 10 }}>Backup restored successfully.</div>}
        {importError && <div style={{ color: T.coral, fontSize: 13, marginTop: 10 }}>{importError}</div>}
      </Panel>
    </div>
  );
}





