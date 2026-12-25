import React, { useState, useEffect, useMemo, useRef } from "react";
import { usePersisted } from "./shared/hooks/usePersisted";
import { DEFAULT_DASHBOARD_LAYOUT, DEFAULT_DASHBOARD_ORDER, WIDGET_DEFS, reconcileWidgetOrder } from "./shared/config/dashboard";
import { APP_STORAGE_VERSION } from "./shared/config/storage";
import { T, GRAD, gradId, glow, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal, Ring } from "./shared/ui/primitives";
import { ModuleSettingsMenu } from "./shared/ui/ModuleSettingsMenu";
import { QuickAddModal } from "./shared/ui/QuickAddModal";
import { LifeOSOnboarding, onboardingStorageKey } from "./shared/ui/LifeOSOnboarding";
import { getWaterForDate, getDashboardOverview, getAvailableLifeScore, getNutritionStats, getHabitStats, getTaskStats, getWeeklyReview } from "./features/dashboard/selectors";
import { normalizeNutritionEntry, normalizeTask, normalizeHabit, normalizeLearningItem, normalizeTransaction } from "./shared/models/lifeosData";
import { DashboardWidgetManager } from "./features/dashboard/DashboardWidgetManager";
import { useDashboardLayout } from "./features/dashboard/useDashboardLayout";
import { computeDashboardInsights } from "./features/dashboard/analytics";
import { DASHBOARD_PRESETS, applyDashboardPreset } from "./features/dashboard/dashboardPresets";
import { HabitsModule } from "./features/habits/HabitsModule";
import { TasksModule } from "./features/tasks/TasksModule";
import { GoalsModule } from "./features/goals/GoalsModule";
import { FinanceModule } from "./features/finance/FinanceModule";
import { EarnModule } from "./features/earning/EarnModule";
import { UnifiedNutritionModule } from "./features/nutrition/NutritionModule";
import { JournalModule } from "./features/journal/JournalModule";
import { LearningModule } from "./features/learning/LearningModule";
import { RelationshipsModule } from "./features/relationships/RelationshipsModule";
import { MemoriesModule } from "./features/memories/MemoriesModule";
import { SettingsModule } from "./features/settings/SettingsModule";
import { AuthScreen } from "./auth/AuthScreen";
import { authApi } from "./auth/authApi";
import { mergeSnapshot } from "./auth/mergeSnapshot";
import { dataApi, flushDataSyncQueue, clearDataSyncQueue } from "./auth/dataApi";
import { apiUrl, sessionHeaders } from "./auth/apiBase";
import { App as CapacitorApp } from "@capacitor/app";
import {
  LayoutGrid, Flame, Target, Wallet, BriefcaseBusiness, Dumbbell, Plus, X, Check,
  TrendingUp, TrendingDown, Trash2, ChevronLeft, ChevronRight,
  Circle, CheckCircle2, Settings2, Sparkles, ListTodo, BookOpen,
  Download, Upload, Smile, Search, CornerDownLeft, Zap, Egg, Footprints, Moon,
  Edit3, Calendar, AlertTriangle, Droplet, Utensils, Coffee, Sun, Cookie, Minus,
  Archive, ArchiveRestore, Bell, GripVertical, Cloud, CloudRain, CloudSnow,
  Award, Lock, Repeat, MapPin, BellRing, BellOff,
  Filter, Timer, Play, Pause, RotateCcw, Link2, Tag, AlignLeft, ListChecks, Paperclip, SlidersHorizontal, Hourglass, Star, Trophy, Ruler, Heart, Lightbulb, Percent,
  PlayCircle, GraduationCap, Cake, Gift, Phone, Users, Bike, Car, Camera, Video, Plane, Send, Navigation, Route, MoreHorizontal
} from "lucide-react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine
} from "recharts";

const FONT_IMPORT = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
`;

const uid = () => Math.random().toString(36).slice(2, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const fmtMoney = (n) => (n < 0 ? "-₹" : "₹") + Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtSleep = (hrs) => { const h = Math.floor(hrs); const m = Math.round((hrs - h) * 60); return `${h}h${m ? " " + m + "m" : ""}`; };
const fmtTime12 = (t) => { const [h, m] = t.split(":").map(Number); const ap = h >= 12 ? "PM" : "AM"; const h12 = h % 12 === 0 ? 12 : h % 12; return `${h12}:${String(m).padStart(2, "0")} ${ap}`; };

function daysAgoArr(n) {
  const arr = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    arr.push(d.toISOString().slice(0, 10));
  }
  return arr;
}

/* ================= TOAST NOTIFICATIONS ================= */
function Toast({ message, type = "info", action, onClose }) {
  const bgColor = type === "success" ? T.teal : type === "error" ? T.coral : T.sky;
  const bgLight = type === "success" ? `${T.teal}20` : type === "error" ? `${T.coral}20` : `${T.sky}20`;
  
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);
  
  return (
    <div className="fixed bottom-6 right-6 max-w-[calc(100vw-2rem)] rounded-lg px-4 py-3 text-sm font-500" style={{
      background: bgLight,
      color: bgColor,
      border: `1px solid ${bgColor}`,
      animation: "slideIn 0.3s ease-out",
      zIndex: 9999,
    }}>
      <div className="flex items-center gap-3"><span>{message}</span>{action && <button type="button" onClick={action.onClick} className="font-semibold underline" style={{ color: bgColor }}>{action.label}</button>}</div>
    </div>
  );
}

function ToastContainer({ toasts, removeToast }) {
  return (
    <div>
      {toasts.map(t => (
        <Toast key={t.id} message={t.message} type={t.type} action={t.action} onClose={() => removeToast(t.id)} />
      ))}
    </div>
  );
}

/* ================= AI ASSISTANT module ================= */
/* Uses the Anthropic API available inside this artifact (fetch to
   /v1/messages — no key needed, it's already provisioned for artifacts).
   Tool-use lets the assistant actually act on the user's data (add a task,
   complete a habit, log a meal, etc.) rather than just describing what to
   do. Conversation history is persisted as plain display text; the raw
   tool_use/tool_result blocks for a given exchange are built fresh each
   time and never stored, which keeps the saved chat simple and keeps every
   API call grounded in *current* data rather than a stale snapshot. */

const ASSISTANT_TOOLS = [
  {
    name: "add_task",
    description: "Add a new task to the user's Tasks list.",
    input_schema: {
      type: "object",
      properties: {
        text: { type: "string", description: "What needs doing" },
        priority: { type: "string", enum: ["High", "Medium", "Low"], description: "Defaults to Medium if unsure" },
        dueDate: { type: "string", description: "YYYY-MM-DD, optional" },
      },
      required: ["text"],
    },
  },
  {
    name: "complete_habit",
    description: "Mark one of the user's existing habits as done for today. Match habitName to the closest existing habit.",
    input_schema: {
      type: "object",
      properties: { habitName: { type: "string", description: "Name or close match of an existing habit" } },
      required: ["habitName"],
    },
  },
  {
    name: "log_transaction",
    description: "Log an income or expense transaction for today.",
    input_schema: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["income", "expense"] },
        category: { type: "string", description: "e.g. Groceries, Salary, Dining, Transport" },
        amount: { type: "number" },
        note: { type: "string" },
      },
      required: ["type", "category", "amount"],
    },
  },
  {
    name: "log_meal",
    description: "Log a meal for today with its nutrition info.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        calories: { type: "number" },
        protein: { type: "number", description: "grams, optional" },
        carbs: { type: "number", description: "grams, optional" },
        fats: { type: "number", description: "grams, optional" },
      },
      required: ["name", "calories"],
    },
  },
  {
    name: "add_journal_entry",
    description: "Write or overwrite today's journal entry.",
    input_schema: {
      type: "object",
      properties: {
        mood: { type: "integer", description: "0=very bad, 1=bad, 2=neutral, 3=good, 4=great. Infer from tone if not stated." },
        text: { type: "string" },
      },
      required: ["text"],
    },
  },
  {
    name: "add_goal",
    description: "Create a new goal.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        category: { type: "string", enum: ["Personal", "Health", "Finance", "Career"] },
        targetDate: { type: "string", description: "YYYY-MM-DD, optional" },
      },
      required: ["title"],
    },
  },
];

function buildAssistantContext(ctx) {
  const { habits, tasks, goals, tx, vitals, calorieLog, workouts, journal } = ctx;
  const today = todayStr();
  const lines = [`Today is ${new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}.`] ;

  const activeHabits = habits.filter(h => !h.archived);
  if (activeHabits.length) {
    const done = activeHabits.filter(h => h.completions[today]).length;
    lines.push(`HABITS (${done}/${activeHabits.length} done today): ` + activeHabits.map(h => `${h.name}${h.completions[today] ? " ✓" : ""}`).join(", "));
  }

  const pending = tasks.filter(t => !t.done);
  if (pending.length) {
    lines.push(`TASKS (${pending.length} pending): ` + pending.slice(0, 8).map(t => `"${t.text}"${t.dueDate ? ` (due ${t.dueDate})` : ""}`).join("; "));
  }

  if (goals.length) {
    lines.push(`GOALS: ` + goals.filter(g => !g.archived).map(g => `"${g.title}" ${g.progress}%`).join(", "));
  }

  const spentToday = tx.filter(t => t.type === "expense" && t.date === today).reduce((s, t) => s + t.amount, 0);
  if (vitals?.dailyBudget) {
    lines.push(`FINANCE: spent ₹${spentToday} today, daily budget ₹${vitals.dailyBudget}, ₹${vitals.dailyBudget - spentToday} remaining.`);
  }

  const todayMeals = calorieLog.filter(c => c.date === today);
  const consumed = todayMeals.reduce((s, c) => s + c.calories, 0);
  if (vitals?.caloriesGoal) {
    lines.push(`NUTRITION: ${consumed}/${vitals.caloriesGoal} kcal today.`);
  }

  const week = daysAgoArr(7);
  const weekMinutes = workouts.filter(w => week.includes(w.date)).reduce((s, w) => s + w.duration, 0);
  if (weekMinutes) lines.push(`FITNESS: ${weekMinutes} minutes trained this week.`);

  if (journal.length) {
    const last = [...journal].sort((a, b) => b.date.localeCompare(a.date))[0];
    lines.push(`JOURNAL: last entry ${fmtDate(last.date)}, mood ${MOODS[last.mood]}.`);
  }

  return lines.join("\n");
}

function executeAssistantTool(name, input, actions) {
  switch (name) {
    case "add_task": {
      const quadrant = input.priority ? QUICK_PRIORITY_TO_QUADRANT[input.priority] || "not_urgent-important" : "not_urgent-important";
      actions.setTasks([normalizeTask({ id: uid(), text: input.text, quadrant, done: false, dueDate: input.dueDate || "", recurrence: "none", tags: [], subtasks: [], notes: "", links: [], goalId: "" }), ...actions.tasks]);
      return `Added task: "${input.text}"${input.dueDate ? ` due ${input.dueDate}` : ""}.`;
    }
    case "complete_habit": {
      const q = input.habitName.toLowerCase();
      const match = actions.habits.find(h => !h.archived && h.name.toLowerCase().includes(q));
      if (!match) return `Couldn't find a habit matching "${input.habitName}". Existing habits: ${actions.habits.filter(h => !h.archived).map(h => h.name).join(", ") || "none"}.`;
      const today = todayStr();
      actions.setHabits(actions.habits.map(h => h.id === match.id ? { ...h, completions: { ...h.completions, [today]: true } } : h));
      return `Marked "${match.name}" as done for today.`;
    }
    case "log_transaction": {
      actions.setTx([normalizeTransaction({ id: uid(), date: todayStr(), type: input.type, category: input.category, amount: input.amount, note: input.note || "", goalId: "" }), ...actions.tx]);
      return `Logged ${input.type} of ₹${input.amount} (${input.category}).`;
    }
    case "log_meal": {
      actions.setCalorieLog([normalizeNutritionEntry({ id: uid(), date: todayStr(), name: input.name, mealType: mealTypeFor(new Date().getHours()), time: nowTimeStr(), calories: input.calories, protein: input.protein || 0, carbs: input.carbs || 0, fats: input.fats || 0, goalId: "" }), ...actions.calorieLog]);
      return `Logged meal: ${input.name} (${input.calories} kcal).`;
    }
    case "add_journal_entry": {
      const today = todayStr();
      actions.setJournal([{ id: uid(), date: today, mood: input.mood ?? 3, text: input.text }, ...actions.journal.filter(j => j.date !== today)]);
      return `Saved today's journal entry.`;
    }
    case "add_goal": {
      actions.setGoals([...actions.goals, {
        id: uid(), title: input.title, category: input.category || "Personal", priority: "Medium", targetDate: input.targetDate || "",
        progress: 0, milestones: [], archived: false, pinned: false, linkedHabitIds: [], linkedTaskIds: [],
        notes: "", links: [], progressHistory: [{ date: todayStr(), progress: 0 }], createdAt: todayStr(), completedAt: null,
      }]);
      return `Created goal: "${input.title}".`;
    }
    default:
      return `Unknown action: ${name}.`;
  }
}

const ASSISTANT_SYSTEM_PROMPT = `You are the LifeOS Assistant, embedded in the user's personal life-management app. You can see a live snapshot of their data (habits, tasks, goals, finance, nutrition, fitness, journal) in the CONTEXT block, and you have tools to act on their behalf: add a task, mark a habit done, log a transaction, log a meal, write a journal entry, or add a goal.

Rules:
- Use the CONTEXT block as ground truth. Never invent numbers that aren't there.
- When the user asks you to do something actionable ("add a task to...", "log that I ate...", "mark X done"), use the matching tool rather than just describing what you'd do.
- Keep replies short and warm — 2-4 sentences unless the user asks for more detail.
- If a request is ambiguous (e.g. which habit they mean), make your best guess from the CONTEXT rather than asking a clarifying question, unless it's genuinely unclear.`;

async function callAssistantAPI(messages, systemPrompt) {
  const res = await fetch(apiUrl("/api/assistant"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...sessionHeaders() },
    body: JSON.stringify({
      system: systemPrompt,
      messages,
      tools: ASSISTANT_TOOLS,
    }),
  });
  return res.json();
}

/* ---------- Chat UI ---------- */

function AssistantAvatar({ size = 26 }) {
  const [g1, g2] = GRAD[T.violet];
  return (
    <div className="flex items-center justify-center rounded-full flex-shrink-0" style={{ width: size, height: size, background: `linear-gradient(135deg, ${g1}, ${g2})` }}>
      <Sparkles size={size * 0.55} color="#14161C" />
    </div>
  );
}

function AssistantMessageBubble({ msg }) {
  if (msg.role === "action") {
    return (
      <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg self-start" style={{ background: T.teal + "14", color: T.teal, border: `1px solid ${T.teal}33` }}>
        <Check size={12} /> {msg.content}
      </div>
    );
  }
  const isUser = msg.role === "user";
  return (
    <div className={`flex items-end gap-2 ${isUser ? "flex-row-reverse self-end" : "self-start"}`} style={{ maxWidth: "85%" }}>
      {!isUser && <AssistantAvatar size={22} />}
      <div
        className="px-3.5 py-2.5 rounded-2xl text-sm"
        style={{
          background: isUser ? `linear-gradient(135deg, ${GRAD[T.sky][0]}, ${GRAD[T.sky][1]})` : T.surface2,
          color: isUser ? "#14161C" : T.text,
          borderBottomRightRadius: isUser ? 4 : 16,
          borderBottomLeftRadius: isUser ? 16 : 4,
          whiteSpace: "pre-wrap",
          lineHeight: 1.5,
        }}
      >
        {msg.content}
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 self-start">
      <AssistantAvatar size={22} />
      <div className="px-3.5 py-3 rounded-2xl flex gap-1" style={{ background: T.surface2, borderBottomLeftRadius: 4 }}>
        {[0, 1, 2].map(i => (
          <span key={i} style={{ width: 6, height: 6, borderRadius: 999, background: T.muted, animation: `assistantDot 1.2s ${i * 0.15}s infinite ease-in-out` }} />
        ))}
      </div>
    </div>
  );
}

const QUICK_PROMPTS = [
  "How's my week looking?",
  "What should I focus on today?",
  "Add a task to call the dentist tomorrow",
  "I just had 2 eggs and toast for breakfast",
];

function AssistantChatBody({ messages, loading, onSend, height }) {
  const [input, setInput] = useState("");
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);

  const submit = () => {
    if (!input.trim() || loading) return;
    onSend(input.trim());
    setInput("");
  };

  return (
    <div className="flex flex-col" style={{ height }}>
      <style>{`@keyframes assistantDot { 0%,60%,100% { opacity: 0.3; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-3px); } }`}</style>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-2.5">
        {messages.length === 0 && (
          <div className="flex flex-col gap-2 mt-2">
            <div className="flex items-center gap-2 mb-1">
              <AssistantAvatar size={26} />
              <span style={{ color: T.muted, fontSize: 13 }}>Ask me anything about your day, or ask me to log something.</span>
            </div>
            {QUICK_PROMPTS.map(p => (
              <button key={p} onClick={() => onSend(p)} className="text-left text-xs px-3 py-2 rounded-xl" style={{ background: T.surface2, color: T.text, border: `1px solid ${T.line}` }}>
                {p}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => <AssistantMessageBubble key={i} msg={m} />)}
        {loading && <TypingIndicator />}
      </div>
        <div className="flex items-center gap-2 p-3" style={{ borderTop: `1px solid ${T.line}` }}>
        <Input
          value={input} onChange={e => setInput(e.target.value)}
          placeholder="Message LifeOS Assistant…"
          onKeyDown={e => e.key === "Enter" && submit()}
          disabled={loading}
        />
        <button
          onClick={submit} disabled={loading || !input.trim()}
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: `linear-gradient(135deg, ${GRAD[T.violet][0]}, ${GRAD[T.violet][1]})`, opacity: loading || !input.trim() ? 0.5 : 1 }}
        >
          <Send size={16} color="#14161C" />
        </button>
      </div>
    </div>
  );
}

function AssistantDrawer({ open, onClose, messages, loading, onSend }) {
  if (!open) return null;
  return (
    <div className="fixed z-40 bottom-40 md:bottom-24 right-5 md:right-8 w-[calc(100%-2.5rem)] max-w-sm">
      <Panel style={{ background: T.surface2, boxShadow: "0 24px 64px -12px rgba(0,0,0,0.6)", padding: 0, overflow: "hidden" }}>
        <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: `1px solid ${T.line}` }}>
          <div className="flex items-center gap-2">
            <AssistantAvatar size={22} />
            <span style={{ fontFamily: "Fraunces, serif", fontSize: 15, color: T.text }}>LifeOS Assistant</span>
          </div>
          <IconBtn title="Close" onClick={onClose}><X size={17} /></IconBtn>
        </div>
        <AssistantChatBody messages={messages} loading={loading} onSend={onSend} height={420} />
      </Panel>
    </div>
  );
}

function AssistantFAB({ onClick }) {
  const [g1, g2] = GRAD[T.violet];
  return (
    <button
      onClick={onClick}
      aria-label="Open AI Assistant"
      className="fixed z-30 flex items-center justify-center rounded-full transition-transform active:scale-90 bottom-24 md:bottom-8 right-5 md:right-8"
      style={{ width: 56, height: 56, background: `linear-gradient(135deg, ${g1}, ${g2})`, boxShadow: `${glow(T.violet, 0.55)}, 0 8px 20px -6px rgba(0,0,0,0.6)`, border: "none" }}
      onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.06)")}
      onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
    >
      <Sparkles size={24} color="#14161C" />
    </button>
  );
}

function AssistantTabPage({ messages, loading, onSend }) {
  return (
    <div className="space-y-4">
      <div>
        <Eyebrow color={T.violet}>Your Companion</Eyebrow>
        <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Assistant</h2>
      </div>
      <Panel style={{ padding: 0, overflow: "hidden" }}>
        <AssistantChatBody messages={messages} loading={loading} onSend={onSend} height={560} />
      </Panel>
    </div>
  );
}

/* ---------------- seed data ---------------- */
const SEED_HABITS = [
  { id: uid(), name: "Morning workout", icon: "💪", color: T.coral, category: "health", impactWeight: 4, reminderTime: "", archived: false, completions: {} },
  { id: uid(), name: "Read 20 minutes", icon: "📖", color: T.brass, category: "mind", impactWeight: 3, reminderTime: "", archived: false, completions: {} },
  { id: uid(), name: "Drink 2L water", icon: "💧", color: T.teal, category: "health", impactWeight: 3, reminderTime: "", archived: false, completions: {} },
  { id: uid(), name: "No phone after 10pm", icon: "🌙", color: T.violet, category: "mind", impactWeight: 2, reminderTime: "", archived: false, completions: {} },
];

const SEED_GOALS = [
  { id: uid(), title: "Run a half marathon", category: "Health", targetDate: "2026-11-01", progress: 35,
    milestones: [
      { id: uid(), text: "Run 5k without stopping", done: true },
      { id: uid(), text: "Run 10k", done: true },
      { id: uid(), text: "Run 15k", done: false },
      { id: uid(), text: "Race day", done: false },
    ] },
  { id: uid(), title: "Build 6-month emergency fund", category: "Finance", targetDate: "2027-01-01", progress: 52,
    milestones: [
      { id: uid(), text: "Save first ₹1,00,000", done: true },
      { id: uid(), text: "Reach ₹3,00,000", done: true },
      { id: uid(), text: "Reach ₹6,00,000", done: false },
    ] },
];

const SEED_TX = [
  { id: uid(), date: todayStr(), type: "expense", category: "Groceries", amount: 64.2, note: "Weekly shop" },
  { id: uid(), date: todayStr(), type: "income", category: "Salary", amount: 3200, note: "Paycheck" },
  { id: uid(), date: daysAgoArr(3)[0], type: "expense", category: "Transport", amount: 22.5, note: "Fuel" },
  { id: uid(), date: daysAgoArr(5)[0], type: "expense", category: "Dining", amount: 38.9, note: "Dinner out" },
];

const SEED_WORKOUTS = [
  { id: uid(), date: todayStr(), type: "Run", duration: 32, calories: 310 },
  { id: uid(), date: daysAgoArr(2)[0], type: "Strength", duration: 45, calories: 260 },
];

const SEED_WEIGHT = daysAgoArr(14).map((d, i) => ({ id: uid(), date: d, value: 78 - i * 0.08 }));

const SEED_TASKS = [
  { id: uid(), text: "Pay electricity bill", quadrant: "urgent-important", done: false, dueDate: todayStr() },
  { id: uid(), text: "Plan next month's budget", quadrant: "not_urgent-important", done: false, dueDate: "" },
  { id: uid(), text: "Reply to non-critical emails", quadrant: "urgent-not_important", done: false, dueDate: "" },
  { id: uid(), text: "Reorganize desk drawer", quadrant: "not_urgent-not_important", done: false, dueDate: "" },
];

const SEED_JOURNAL = [
  { id: uid(), date: todayStr(), mood: 4, text: "Good energy today. Got through my morning routine and felt focused at work." },
];

const SEED_SCHEDULE = [
  { id: uid(), time: "08:00", label: "Gym" },
  { id: uid(), time: "10:00", label: "College" },
  { id: uid(), time: "16:00", label: "Study" },
  { id: uid(), time: "20:00", label: "Journal" },
];

const SEED_VITALS = {
  caloriesGoal: 2500,
  proteinGoal: 180,
  fatsGoal: 70,
  carbsGoal: 250,
  waterGoal: 2500,
  steps: 8500, stepsGoal: 10000,
  sleepHours: 7.75, sleepGoal: 8,
  dailyBudget: 1500,
  theme: "dark",  // dark, light, auto
  unitSystem: "metric",  // metric, imperial
  calorieUnit: "kcal",  // kcal, kJ
  waterUnit: "ml",  // ml, liters, cups
  weightUnit: "kg",  // kg, lbs
};

const EMPTY_VITALS = {
  caloriesGoal: 2200,
  proteinGoal: 150,
  fatsGoal: 70,
  carbsGoal: 250,
  waterGoal: 2500,
  steps: 0,
  stepsGoal: 10000,
  sleepHours: 0,
  sleepGoal: 8,
  dailyBudget: 0,
  theme: "dark",
  unitSystem: "metric",
  calorieUnit: "kcal",
  waterUnit: "ml",
  weightUnit: "kg",
};

// Water is logged as one running ml total per date — { "2026-08-01": 1500, ... } —
// which keeps the tracker's tap-to-fill glasses trivial to reconcile.
const SEED_WATERLOG = {};
const WATER_UNIT_ML = 250;

// Meal-type metadata shared by the Nutrition module's timeline and quick-add flow.
const MEAL_TYPES = [
  { id: "breakfast", label: "Breakfast", icon: Coffee, color: T.gold },
  { id: "lunch", label: "Lunch", icon: Sun, color: T.brass },
  { id: "dinner", label: "Dinner", icon: Moon, color: T.violet },
  { id: "snack", label: "Snacks", icon: Cookie, color: T.coral },
];
function MealTimingBreakdown({ calorieLog, today }) {
  const mealTypes = ["breakfast", "lunch", "dinner", "snack"];
  const mealLabels = { breakfast: "🌅 Breakfast", lunch: "🍽️ Lunch", dinner: "🌙 Dinner", snack: "🍿 Snacks" };
  const mealColors = { breakfast: T.sky, lunch: T.teal, dinner: T.coral, snack: T.brass };
  
  const mealData = useMemo(() => {
    const todayMeals = (calorieLog || []).filter(c => c.date === today);
    const breakdown = {};
    mealTypes.forEach(mt => { breakdown[mt] = 0; });
    todayMeals.forEach(m => {
      const mt = m.mealType || "snack";
      if (breakdown.hasOwnProperty(mt)) breakdown[mt] += m.calories || 0;
    });
    return breakdown;
  }, [calorieLog, today]);
  
  const total = Object.values(mealData).reduce((s, v) => s + v, 0);
  
  return (
    <Panel style={{ padding: 16 }}>
      <Eyebrow>Today's Meals</Eyebrow>
      <div className="space-y-2 mt-3">
        {mealTypes.map(mt => {
          const cal = Math.round(mealData[mt]);
          const pct = total > 0 ? Math.round((cal / total) * 100) : 0;
          return (
            <div key={mt}>
              <div className="flex items-center justify-between text-sm mb-1">
                <span style={{ color: T.text }}>{mealLabels[mt]}</span>
                <span style={{ color: mealColors[mt], fontFamily: "JetBrains Mono", fontWeight: 600 }}>{cal} kcal</span>
              </div>
              <div style={{ height: 8, background: T.line, borderRadius: 4, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${pct}%`, background: mealColors[mt], transition: "width 0.3s" }} />
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

const nowTimeStr = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

const SEED_PROFILE = { name: "" };
const EMPTY_HABITS = [];
const EMPTY_GOALS = [];
const EMPTY_TX = [];
const EMPTY_WORKOUTS = [];
const EMPTY_WEIGHT = [];
const EMPTY_TASKS = [];
const EMPTY_JOURNAL = [];
const EMPTY_SCHEDULE = [];
const EMPTY_WATERLOG = {};
const EMPTY_WATER_INTAKE = [];
const EMPTY_PROFILE = { name: "" };
const EMPTY_INTEGRATIONS = { strava: { connected: false }, samsungHealth: { connected: false } };

const EMPTY_CALENDAR_EVENTS = [];
const EMPTY_CALORIELOG = [];
const EMPTY_MACRO_LOG = [];

// Enhanced Finance: Budgets and Savings Goals
const EMPTY_BUDGETS = [];
const EMPTY_SAVINGS_GOALS = [];
// Transaction categories - used for BOTH transactions AND budgets to ensure proper matching
const TRANSACTION_CATEGORIES = ["Groceries", "Rent", "Transport", "Dining", "Salary", "Investing", "Entertainment", "Health", "Other"];

// Preset foods for quick logging
const PRESET_FOODS = [
  { name: "🍗 Chicken Breast", calories: 165, protein: 31, carbs: 0, fats: 3.6 },
  { name: "🍚 Rice (1 cup)", calories: 205, protein: 4, carbs: 45, fats: 0.3 },
  { name: "🥚 Egg (1)", calories: 155, protein: 13, carbs: 1.1, fats: 11 },
  { name: "🥤 Protein Shake", calories: 200, protein: 25, carbs: 10, fats: 3 },
  { name: "🍲 Greek Yogurt", calories: 150, protein: 20, carbs: 9, fats: 5 },
  { name: "🍌 Banana", calories: 105, protein: 1.3, carbs: 27, fats: 0.3 },
  { name: "🥕 Broccoli (1 cup)", calories: 55, protein: 3.7, carbs: 11, fats: 0.6 },
  { name: "🍞 Bread (1 slice)", calories: 80, protein: 4, carbs: 14, fats: 1 },
];

// Enhanced Learning: More resource types and categories
const EMPTY_LEARNING_ITEMS = [];
const LEARNING_CATEGORIES = [
  { id: "programming", emoji: "💻", label: "Programming" },
  { id: "finance", emoji: "💰", label: "Finance" },
  { id: "business", emoji: "📈", label: "Business" },
  { id: "selfimprovement", emoji: "🧠", label: "Self Improvement" },
  { id: "fitness", emoji: "🏋️", label: "Fitness" },
  { id: "engineering", emoji: "🎓", label: "Engineering" },
  { id: "science", emoji: "🔬", label: "Science" },
  { id: "languages", emoji: "🌍", label: "Languages" },
];

// Digital Memories System
const EMPTY_MEMORIES = [];
const MEMORY_CATEGORIES = [
  { id: "travel", emoji: "✈️", label: "Travel" },
  { id: "events", emoji: "🎉", label: "Events" },
  { id: "relationships", emoji: "❤️", label: "Relationships" },
  { id: "family", emoji: "👨‍👩‍👦", label: "Family" },
  { id: "education", emoji: "🎓", label: "Education" },
  { id: "achievements", emoji: "🏆", label: "Achievements" },
  { id: "everyday", emoji: "🌅", label: "Everyday Moments" },
  { id: "birthday", emoji: "🎂", label: "Birthdays" },
];

/* ================= HABITS module ================= */
// EXTRACTED TO: src/features/habits/HabitsModule.jsx
// Export: HabitsModule, HABIT_CATEGORIES



/* ================= GOALS module ================= */

const GOAL_PRIORITY = {
  High: { color: T.coral },
  Medium: { color: T.gold },
  Low: { color: T.muted },
};

// ---- Feature 7: progress history log ----
// Called any time a goal's progress changes (milestone toggle, manual
// slider). Keeps one entry per calendar day so the trend line stays clean
// even if progress is nudged multiple times in one sitting.
function logGoalProgress(goal, newProgress) {
  const today = todayStr();
  const history = (goal.progressHistory || []).filter(h => h.date !== today);
  return {
    ...goal,
    progress: newProgress,
    progressHistory: [...history, { date: today, progress: newProgress }].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

// ---- Feature 2: countdown ----
function goalCountdown(targetDate) {
  if (!targetDate) return null;
  const days = Math.ceil((new Date(targetDate + "T00:00:00") - new Date(todayStr() + "T00:00:00")) / 86400000);
  if (days < 0) return { text: `Overdue by ${Math.abs(days)}d`, color: T.coral };
  if (days === 0) return { text: "Due today", color: T.coral };
  return { text: `${days} days left`, color: days <= 7 ? T.gold : T.muted };
}

// ---- Feature 3: completion prediction (simple velocity projection, not literal AI) ----
// Looks at the goal's own progress history: if it has at least two data
// points, projects forward at the recent rate of change. This is a
// deliberately simple heuristic — no external model call — but reads the
// same as an "AI prediction" feature to the user.
function predictCompletion(goal) {
  const hist = (goal.progressHistory || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  if (goal.progress >= 100) return { status: "done" };
  if (hist.length < 2) return { status: "insufficient" };
  const first = hist[0], last = hist[hist.length - 1];
  const daysElapsed = (new Date(last.date) - new Date(first.date)) / 86400000;
  if (daysElapsed <= 0) return { status: "insufficient" };
  const rate = (last.progress - first.progress) / daysElapsed;
  if (rate <= 0.05) return { status: "stalled" };
  const daysNeeded = (100 - last.progress) / rate;
  const predictedDate = new Date(last.date + "T00:00:00");
  predictedDate.setDate(predictedDate.getDate() + Math.round(daysNeeded));
  const predictedStr = predictedDate.toISOString().slice(0, 10);
  const onTrack = goal.targetDate ? predictedDate <= new Date(goal.targetDate + "T00:00:00") : true;
  return { status: "predicted", date: predictedStr, onTrack };
}

function PredictionLine({ goal }) {
  const p = predictCompletion(goal);
  if (p.status === "done") return <div className="flex items-center gap-1.5 text-xs" style={{ color: T.teal }}><Sparkles size={12} /> Goal complete</div>;
  if (p.status === "insufficient") return <div className="flex items-center gap-1.5 text-xs" style={{ color: T.muted }}><Sparkles size={12} /> Not enough history yet to predict</div>;
  if (p.status === "stalled") return <div className="flex items-center gap-1.5 text-xs" style={{ color: T.coral }}><Sparkles size={12} /> Progress has stalled recently</div>;
  const color = p.onTrack ? T.teal : T.coral;
  const label = p.onTrack ? "On track to finish by" : "Behind pace — projected";
  return (
    <div className="flex items-center gap-1.5 text-xs" style={{ color }}>
      <Sparkles size={12} /> {label} {fmtDate(p.date)}
    </div>
  );
}

// ---- Feature 7: mini trend chart ----
function GoalTrendChart({ history, color, height = 60 }) {
  const data = (history || []).map(h => ({ date: fmtDate(h.date), progress: h.progress }));
  if (data.length < 2) {
    return <div style={{ height, display: "flex", alignItems: "center", color: T.muted, fontSize: 11 }}>Not enough data for a trend yet.</div>;
  }
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <XAxis dataKey="date" hide />
          <YAxis domain={[0, 100]} hide />
          <Tooltip contentStyle={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text, fontSize: 12 }} />
          <Line type="monotone" dataKey="progress" stroke={color} strokeWidth={2} dot={{ r: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---- Feature 1: link habits & tasks ----
function LinkedItemsPicker({ label, color, icon: Icon, allItems, getLabel, linkedIds, onToggle }) {
  return (
    <div>
      <Eyebrow icon={Icon} color={color}>{label}</Eyebrow>
      <div className="space-y-1.5 max-h-40 overflow-y-auto">
        {allItems.length === 0 && <div style={{ color: T.muted, fontSize: 12.5 }}>None yet.</div>}
        {allItems.map(item => {
          const checked = linkedIds.includes(item.id);
          return (
            <button key={item.id} onClick={() => onToggle(item.id)} className="flex items-center gap-2 text-sm w-full text-left">
              {checked ? <CheckCircle2 size={15} color={color} /> : <Circle size={15} color={T.line} />}
              <span style={{ color: checked ? T.text : T.muted }}>{getLabel(item)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---- Feature 5: Goal Details Drawer ----
function GoalDetailDrawer({ goal, habits, tasks, onClose, onUpdate, onDelete }) {
  const [notes, setNotes] = useState(goal.notes || "");
  const [newLink, setNewLink] = useState("");
  const links = goal.links || [];
  const linkedHabitIds = goal.linkedHabitIds || [];
  const linkedTaskIds = goal.linkedTaskIds || [];

  const saveNotes = () => onUpdate(goal.id, { notes });

  const addLink = () => {
    if (!newLink.trim()) return;
    const url = /^https?:\/\//i.test(newLink.trim()) ? newLink.trim() : `https://${newLink.trim()}`;
    onUpdate(goal.id, { links: [...links, { id: uid(), url }] });
    setNewLink("");
  };
  const removeLink = (id) => onUpdate(goal.id, { links: links.filter(l => l.id !== id) });

  const toggleHabit = (id) => onUpdate(goal.id, { linkedHabitIds: linkedHabitIds.includes(id) ? linkedHabitIds.filter(x => x !== id) : [...linkedHabitIds, id] });
  const toggleTask = (id) => onUpdate(goal.id, { linkedTaskIds: linkedTaskIds.includes(id) ? linkedTaskIds.filter(x => x !== id) : [...linkedTaskIds, id] });

  const setProgress = (val) => onUpdate(goal.id, logGoalProgress(goal, val));

  const catColor = { Health: T.coral, Finance: T.teal, Career: T.brass, Personal: T.violet };
  const color = catColor[goal.category] || T.violet;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(6,8,11,0.6)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-sm overflow-y-auto" style={{ background: T.surface2, borderLeft: `1px solid ${T.line}` }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${T.line}` }}>
          <div style={{ fontFamily: "Fraunces, serif", fontSize: 17, color: T.text }}>{goal.title}</div>
          <IconBtn title="Close" onClick={onClose}><X size={18} /></IconBtn>
        </div>

        <div className="p-5 space-y-5">
          <GoalTrendChart history={goal.progressHistory} color={color} height={90} />
          <PredictionLine goal={goal} />

          <div>
            <Eyebrow>Progress</Eyebrow>
            <div className="flex items-center gap-3">
              <input type="range" min="0" max="100" value={goal.progress} onChange={e => setProgress(+e.target.value)} className="flex-1" />
              <span style={{ fontFamily: "JetBrains Mono, monospace", color: T.text, width: 40, textAlign: "right" }}>{goal.progress}%</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Eyebrow>Target date</Eyebrow>
              <Input type="date" value={goal.targetDate || ""} onChange={e => onUpdate(goal.id, { targetDate: e.target.value })} />
            </div>
            <div>
              <Eyebrow>Priority</Eyebrow>
              <Select value={goal.priority || "Medium"} onChange={e => onUpdate(goal.id, { priority: e.target.value })}>
                {["High", "Medium", "Low"].map(p => <option key={p}>{p}</option>)}
              </Select>
            </div>
          </div>

          <LinkedItemsPicker
            label="Linked habits" color={T.brass} icon={Flame}
            allItems={habits.filter(h => !h.archived)} getLabel={h => `${h.icon} ${h.name}`}
            linkedIds={linkedHabitIds} onToggle={toggleHabit}
          />
          <LinkedItemsPicker
            label="Linked tasks" color={T.sky} icon={ListTodo}
            allItems={tasks.filter(t => !t.done)} getLabel={t => t.text}
            linkedIds={linkedTaskIds} onToggle={toggleTask}
          />

          <div>
            <Eyebrow icon={AlignLeft}>Notes</Eyebrow>
            <textarea
              value={notes} onChange={e => setNotes(e.target.value)} onBlur={saveNotes} rows={4}
              className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none"
              style={{ background: T.surface, border: `1px solid ${T.line}`, color: T.text, fontFamily: "Inter, sans-serif" }}
              placeholder="Why this goal matters, plan of attack, etc."
            />
          </div>

          <div>
            <Eyebrow icon={Paperclip}>Resources & attachments</Eyebrow>
            <div className="space-y-1.5 mb-2">
              {links.map(l => (
                <div key={l.id} className="flex items-center gap-2 text-sm">
                  <Link2 size={13} color={T.sky} />
                  <a href={l.url} target="_blank" rel="noreferrer" className="flex-1 truncate" style={{ color: T.sky }}>{l.url}</a>
                  <IconBtn title="Remove link" danger onClick={() => removeLink(l.id)}><Trash2 size={13} /></IconBtn>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input value={newLink} onChange={e => setNewLink(e.target.value)} placeholder="Paste a link…" onKeyDown={e => e.key === "Enter" && addLink()} />
              <button onClick={addLink} className="px-3 rounded-lg" style={{ background: T.surface, color: T.sky, border: `1px solid ${T.line}` }}><Plus size={16} /></button>
            </div>
          </div>

          <button onClick={() => { onDelete(goal.id); onClose(); }} className="flex items-center gap-2 text-sm font-medium" style={{ color: T.coral }}>
            <Trash2 size={15} /> Delete goal
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= FINANCE module ================= */

/* ================= UNIFIED NUTRITION Module (Water + Food Macros) ================= */

const QUADRANTS = [
  { id: "urgent-important", label: "Do first", sub: "Urgent & important", color: T.coral },
  { id: "not_urgent-important", label: "Schedule", sub: "Important, not urgent", color: T.sky },
  { id: "urgent-not_important", label: "Delegate", sub: "Urgent, not important", color: T.brass },
  { id: "not_urgent-not_important", label: "Eliminate", sub: "Neither urgent nor important", color: T.muted },
];

const PRIORITY_MAP = {
  "urgent-important": { label: "High", color: T.coral },
  "not_urgent-important": { label: "Medium", color: T.gold },
  "urgent-not_important": { label: "Medium", color: T.gold },
  "not_urgent-not_important": { label: "Low", color: T.muted },
};
const QUICK_PRIORITY_TO_QUADRANT = { High: "urgent-important", Medium: "not_urgent-important", Low: "not_urgent-not_important" };
const RECURRENCE_DAYS = { daily: 1, weekly: 7 };
const RECURRENCE_LABEL = { none: "One-time", daily: "Daily", weekly: "Weekly" };

// Dashboard widgets are stored as an ordered id list so they can be
// drag-reordered; new widgets shipped later get appended automatically
// for anyone with an existing saved order (see reconcileWidgetOrder).
function shiftDateStr(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---- Feature 6: Quick Add using natural language ----
// Heuristic parser: pulls a time ("6pm", "6:30 PM", "18:00"), a relative day
// ("today"/"tomorrow"/a weekday name), and returns whatever text is left.
function parseQuickAdd(raw) {
  let text = raw.trim();
  let dueDate = "";
  let reminderTime = "";

  const time12 = text.match(/\b(\d{1,2})(?::(\d{2}))?\s?(am|pm|AM|PM)\b/);
  const time24 = !time12 ? text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/) : null;
  if (time12) {
    let h = parseInt(time12[1], 10);
    const m = time12[2] ? parseInt(time12[2], 10) : 0;
    const isPM = /pm/i.test(time12[3]);
    if (isPM && h !== 12) h += 12;
    if (!isPM && h === 12) h = 0;
    reminderTime = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    text = text.replace(time12[0], "").trim();
  } else if (time24) {
    reminderTime = `${time24[1].padStart(2, "0")}:${time24[2]}`;
    text = text.replace(time24[0], "").trim();
  }

  const lower = text.toLowerCase();
  if (/\btomorrow\b/.test(lower)) {
    dueDate = shiftDateStr(todayStr(), 1);
    text = text.replace(/\btomorrow\b/i, "").trim();
  } else if (/\btoday\b/.test(lower)) {
    dueDate = todayStr();
    text = text.replace(/\btoday\b/i, "").trim();
  } else {
    const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    for (let i = 0; i < 7; i++) {
      const re = new RegExp(`\\b${weekdays[i]}\\b`, "i");
      if (re.test(text)) {
        const d = new Date();
        const diff = (i - d.getDay() + 7) % 7 || 7;
        d.setDate(d.getDate() + diff);
        dueDate = d.toISOString().slice(0, 10);
        text = text.replace(re, "").trim();
        break;
      }
    }
  }

  text = text.replace(/\s{2,}/g, " ").replace(/^[,\-\s]+|[,\-\s]+$/g, "").trim();
  return { text: text || raw.trim(), dueDate, reminderTime };
}

// ---- Feature 8: Focus / Pomodoro ----
function PomodoroModal({ task, onClose }) {
  const FOCUS_LEN = 25 * 60;
  const BREAK_LEN = 5 * 60;
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_LEN);
  const [running, setRunning] = useState(true);
  const [mode, setMode] = useState("focus");

  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) {
          setMode(m => (m === "focus" ? "break" : "focus"));
          return mode === "focus" ? BREAK_LEN : FOCUS_LEN;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [running, mode]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const total = mode === "focus" ? FOCUS_LEN : BREAK_LEN;
  const pct = 1 - secondsLeft / total;
  const color = mode === "focus" ? T.coral : T.teal;

  const reset = () => { setMode("focus"); setSecondsLeft(FOCUS_LEN); setRunning(true); };

  return (
    <Modal title={mode === "focus" ? "Focus session" : "Break"} onClose={onClose}>
      <div className="flex flex-col items-center gap-4 py-2">
        <div style={{ color: T.muted, fontSize: 13, textAlign: "center" }}>{task.text}</div>
        <div style={{ position: "relative", width: 160, height: 160 }}>
          <Ring pct={pct} color={color} size={160} stroke={12} label="" value="" />
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 32, color: T.text }}>{mm}:{ss}</div>
          </div>
        </div>
        <div className="flex gap-2">
          <PrimaryBtn color={color} onClick={() => setRunning(r => !r)}>
            {running ? <><Pause size={16} /> Pause</> : <><Play size={16} /> Resume</>}
          </PrimaryBtn>
          <button onClick={reset} className="px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2" style={{ background: T.surface2, color: T.muted, border: `1px solid ${T.line}` }}>
            <RotateCcw size={15} /> Reset
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---- Feature 5: Task Detail Drawer (notes, subtasks, links, reminder, recurrence, tags) ----
function TaskDetailDrawer({ task, onClose, onUpdate, onDelete }) {
  const [notes, setNotes] = useState(task.notes || "");
  const [newSubtask, setNewSubtask] = useState("");
  const [newLink, setNewLink] = useState("");
  const [tagsInput, setTagsInput] = useState((task.tags || []).join(", "));

  const subtasks = task.subtasks || [];
  const links = task.links || [];
  const doneCount = subtasks.filter(s => s.done).length;

  const saveNotes = () => onUpdate(task.id, { notes });
  const saveTags = () => onUpdate(task.id, { tags: tagsInput.split(",").map(t => t.trim()).filter(Boolean) });

  const addSubtask = () => {
    if (!newSubtask.trim()) return;
    onUpdate(task.id, { subtasks: [...subtasks, { id: uid(), text: newSubtask.trim(), done: false }] });
    setNewSubtask("");
  };
  const toggleSubtask = (id) => onUpdate(task.id, { subtasks: subtasks.map(s => s.id === id ? { ...s, done: !s.done } : s) });
  const removeSubtask = (id) => onUpdate(task.id, { subtasks: subtasks.filter(s => s.id !== id) });

  const addLink = () => {
    if (!newLink.trim()) return;
    const url = /^https?:\/\//i.test(newLink.trim()) ? newLink.trim() : `https://${newLink.trim()}`;
    onUpdate(task.id, { links: [...links, { id: uid(), url }] });
    setNewLink("");
  };
  const removeLink = (id) => onUpdate(task.id, { links: links.filter(l => l.id !== id) });

  const pr = PRIORITY_MAP[task.quadrant] || PRIORITY_MAP["not_urgent-not_important"];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(6,8,11,0.6)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-sm overflow-y-auto" style={{ background: T.surface2, borderLeft: `1px solid ${T.line}` }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${T.line}` }}>
          <div className="flex items-center gap-2">
            <span style={{ width: 8, height: 8, borderRadius: 999, background: pr.color }} />
            <div style={{ fontFamily: "Fraunces, serif", fontSize: 17, color: T.text }}>{task.text}</div>
          </div>
          <IconBtn title="Close" onClick={onClose}><X size={18} /></IconBtn>
        </div>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Eyebrow>Due date</Eyebrow>
              <Input type="date" value={task.dueDate || ""} onChange={e => onUpdate(task.id, { dueDate: e.target.value })} />
            </div>
            <div>
              <Eyebrow>Reminder</Eyebrow>
              <Input type="time" value={task.reminderTime || ""} onChange={e => onUpdate(task.id, { reminderTime: e.target.value })} />
            </div>
          </div>

          <div>
            <Eyebrow>Quadrant / priority</Eyebrow>
            <Select value={task.quadrant} onChange={e => onUpdate(task.id, { quadrant: e.target.value })}>
              {QUADRANTS.map(q => <option key={q.id} value={q.id}>{q.label} — {q.sub}</option>)}
            </Select>
          </div>

          <div>
            <Eyebrow>Recurrence</Eyebrow>
            <Select value={task.recurrence || "none"} onChange={e => onUpdate(task.id, { recurrence: e.target.value })}>
              <option value="none">One-time</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </Select>
          </div>

          <div>
            <Eyebrow icon={Tag}>Tags</Eyebrow>
            <div className="flex gap-2">
              <Input value={tagsInput} onChange={e => setTagsInput(e.target.value)} placeholder="work, urgent, errand" onBlur={saveTags} onKeyDown={e => e.key === "Enter" && saveTags()} />
            </div>
            {(task.tags || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {task.tags.map(t => (
                  <span key={t} className="text-xs px-2 py-0.5 rounded-full" style={{ background: T.surface, color: T.muted, border: `1px solid ${T.line}` }}>{t}</span>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Eyebrow icon={ListChecks}>Subtasks {subtasks.length > 0 && <span style={{ color: T.muted }}>({doneCount}/{subtasks.length})</span>}</Eyebrow>
            </div>
            <div className="space-y-1.5 mb-2">
              {subtasks.map(s => (
                <div key={s.id} className="flex items-center gap-2 text-sm">
                  <button onClick={() => toggleSubtask(s.id)}>
                    {s.done ? <CheckCircle2 size={16} color={T.teal} /> : <Circle size={16} color={T.line} />}
                  </button>
                  <span style={{ flex: 1, color: s.done ? T.muted : T.text, textDecoration: s.done ? "line-through" : "none" }}>{s.text}</span>
                  <IconBtn title="Remove subtask" danger onClick={() => removeSubtask(s.id)}><Trash2 size={13} /></IconBtn>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input value={newSubtask} onChange={e => setNewSubtask(e.target.value)} placeholder="Add subtask…" onKeyDown={e => e.key === "Enter" && addSubtask()} />
              <button onClick={addSubtask} className="px-3 rounded-lg" style={{ background: T.surface, color: T.sky, border: `1px solid ${T.line}` }}><Plus size={16} /></button>
            </div>
          </div>

          <div>
            <Eyebrow icon={AlignLeft}>Notes</Eyebrow>
            <textarea
              value={notes} onChange={e => setNotes(e.target.value)} onBlur={saveNotes} rows={4}
              className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none"
              style={{ background: T.surface, border: `1px solid ${T.line}`, color: T.text, fontFamily: "Inter, sans-serif" }}
              placeholder="Any context, links to docs, etc."
            />
          </div>

          <div>
            <Eyebrow icon={Paperclip}>Links</Eyebrow>
            <div className="space-y-1.5 mb-2">
              {links.map(l => (
                <div key={l.id} className="flex items-center gap-2 text-sm">
                  <Link2 size={13} color={T.sky} />
                  <a href={l.url} target="_blank" rel="noreferrer" className="flex-1 truncate" style={{ color: T.sky }}>{l.url}</a>
                  <IconBtn title="Remove link" danger onClick={() => removeLink(l.id)}><Trash2 size={13} /></IconBtn>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input value={newLink} onChange={e => setNewLink(e.target.value)} placeholder="Paste a link…" onKeyDown={e => e.key === "Enter" && addLink()} />
              <button onClick={addLink} className="px-3 rounded-lg" style={{ background: T.surface, color: T.sky, border: `1px solid ${T.line}` }}><Plus size={16} /></button>
            </div>
          </div>

          <button onClick={() => { onDelete(task.id); onClose(); }} className="flex items-center gap-2 text-sm font-medium" style={{ color: T.coral }}>
            <Trash2 size={15} /> Delete task
          </button>
        </div>
      </div>
    </div>
  );
}

function TasksModule_OLD({ tasks, setTasks }) {
  const [showAdd, setShowAdd] = useState(false);
  const [quickText, setQuickText] = useState("");
  const [text, setText] = useState("");
  const [quadrant, setQuadrant] = useState("urgent-important");
  const [dueDate, setDueDate] = useState("");
  const [reminderTime, setReminderTime] = useState("");
  const [recurrence, setRecurrence] = useState("none");
  const [tagsInput, setTagsInput] = useState("");

  const [dragId, setDragId] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [focusTask, setFocusTask] = useState(null);

  // Feature 7: search, filter, sort
  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [sortBy, setSortBy] = useState("none");

  const today = todayStr();

  const allTags = useMemo(() => {
    const set = new Set();
    tasks.forEach(t => (t.tags || []).forEach(tag => set.add(tag)));
    return [...set];
  }, [tasks]);

  const addTaskFull = () => {
    if (!text.trim()) return;
    setTasks([{
      id: uid(), text: text.trim(), quadrant, done: false, dueDate, reminderTime, recurrence,
      tags: tagsInput.split(",").map(t => t.trim()).filter(Boolean),
      subtasks: [], notes: "", links: [],
    }, ...tasks]);
    setText(""); setDueDate(""); setReminderTime(""); setRecurrence("none"); setTagsInput(""); setShowAdd(false);
  };

  // Feature 6: quick add with natural language parsing
  const addQuick = () => {
    if (!quickText.trim()) return;
    const parsed = parseQuickAdd(quickText);
    setTasks([{
      id: uid(), text: parsed.text, quadrant: "urgent-important", done: false,
      dueDate: parsed.dueDate, reminderTime: parsed.reminderTime, recurrence: "none",
      tags: [], subtasks: [], notes: "", links: [],
    }, ...tasks]);
    setQuickText("");
  };

  // Feature 4: recurring tasks — completing one spawns the next occurrence
  const toggle = (id) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    const willBeDone = !task.done;
    let next = tasks.map(t => t.id === id ? { ...t, done: willBeDone } : t);
    if (willBeDone && task.recurrence && task.recurrence !== "none") {
      const addDays = RECURRENCE_DAYS[task.recurrence] || 1;
      const base = task.dueDate || today;
      next = [{ ...task, id: uid(), done: false, dueDate: shiftDateStr(base, addDays) }, ...next];
    }
    setTasks(next);
  };

  const remove = (id) => setTasks(tasks.filter(t => t.id !== id));
  const updateTask = (id, updates) => setTasks(tasks.map(t => t.id === id ? { ...t, ...updates } : t));

  // Feature 1: drag & drop between quadrants
  const onDropOnQuadrant = (quadrantId) => {
    if (!dragId) return;
    setTasks(tasks.map(t => t.id === dragId ? { ...t, quadrant: quadrantId } : t));
    setDragId(null);
  };

  const pendingCount = tasks.filter(t => !t.done).length;

  // Feature 7: apply search / filter / sort within each quadrant
  const visibleFor = (quadrantId) => {
    let list = tasks.filter(t => t.quadrant === quadrantId);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(t => t.text.toLowerCase().includes(q) || (t.tags || []).some(tag => tag.toLowerCase().includes(q)));
    }
    if (priorityFilter !== "all") {
      list = list.filter(t => (PRIORITY_MAP[t.quadrant]?.label || "Low") === priorityFilter);
    }
    if (tagFilter !== "all") {
      list = list.filter(t => (t.tags || []).includes(tagFilter));
    }
    if (sortBy === "dueDate") {
      list = [...list].sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
    } else if (sortBy === "priority") {
      const rank = { High: 0, Medium: 1, Low: 2 };
      list = [...list].sort((a, b) => rank[PRIORITY_MAP[a.quadrant]?.label] - rank[PRIORITY_MAP[b.quadrant]?.label]);
    } else if (sortBy === "tag") {
      list = [...list].sort((a, b) => (a.tags?.[0] || "").localeCompare(b.tags?.[0] || ""));
    }
    return list;
  };

  const detailTask = tasks.find(t => t.id === detailId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Eyebrow color={T.sky}>Today's Actions</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Tasks</h2>
        </div>
        <PrimaryBtn color={T.sky} onClick={() => setShowAdd(true)}><Plus size={16} /> New task</PrimaryBtn>
      </div>

      {/* Feature 6: quick add bar */}
      <div className="flex gap-2">
        <Input
          value={quickText} onChange={e => setQuickText(e.target.value)}
          placeholder='Quick add — try "Gym tomorrow 6 PM"'
          onKeyDown={e => e.key === "Enter" && addQuick()}
        />
        <button onClick={addQuick} className="px-4 rounded-lg text-sm font-semibold" style={{ background: T.surface2, color: T.sky, border: `1px solid ${T.line}` }}>
          Add
        </button>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div style={{ color: T.muted, fontSize: 13 }}>{pendingCount} pending · {tasks.length - pendingCount} done</div>

        {/* Feature 7: search / filter / sort */}
        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg" style={{ background: T.surface2, border: `1px solid ${T.line}` }}>
            <Search size={13} color={T.muted} />
            <input
              value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Search…" className="bg-transparent outline-none text-xs"
              style={{ color: T.text, width: 110 }}
            />
          </div>
          <Select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} style={{ width: 110 }}>
            <option value="all">All priority</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
          {allTags.length > 0 && (
            <Select value={tagFilter} onChange={e => setTagFilter(e.target.value)} style={{ width: 110 }}>
              <option value="all">All tags</option>
              {allTags.map(t => <option key={t} value={t}>{t}</option>)}
            </Select>
          )}
          <Select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ width: 130 }}>
            <option value="none">Sort: default</option>
            <option value="priority">Sort: priority</option>
            <option value="dueDate">Sort: due date</option>
            <option value="tag">Sort: tag</option>
          </Select>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {QUADRANTS.map(q => {
          const items = visibleFor(q.id);
          return (
            <Panel
              key={q.id} style={{ padding: 16, minHeight: 160 }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDropOnQuadrant(q.id)}
            >
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div style={{ color: q.color, fontFamily: "Fraunces, serif", fontSize: 16 }}>{q.label}</div>
                  <div style={{ color: T.muted, fontSize: 11 }}>{q.sub}</div>
                </div>
                <div style={{ color: T.muted, fontSize: 12, fontFamily: "JetBrains Mono, monospace" }}>{items.length}</div>
              </div>
              <div className="space-y-1.5">
                {items.map(t => {
                  const subtasks = t.subtasks || [];
                  const doneSub = subtasks.filter(s => s.done).length;
                  return (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={() => setDragId(t.id)}
                      className="flex items-center gap-2 group py-1"
                      style={{ opacity: dragId === t.id ? 0.4 : 1, cursor: "grab" }}
                    >
                      <GripVertical size={13} color={T.muted} />
                      <button aria-label={t.done ? `Mark ${t.text} as not done` : `Mark ${t.text} as done`} onClick={() => toggle(t.id)}>
                        {t.done ? <CheckCircle2 size={16} color={q.color} /> : <Circle size={16} color={T.line} />}
                      </button>
                      <button onClick={() => setDetailId(t.id)} className="flex-1 text-left">
                        <span className="text-sm" style={{ color: t.done ? T.muted : T.text, textDecoration: t.done ? "line-through" : "none" }}>
                          {t.text}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          {t.dueDate && <span style={{ fontSize: 10.5, color: T.muted }}>{fmtDate(t.dueDate)}</span>}
                          {t.reminderTime && <span className="flex items-center gap-0.5" style={{ fontSize: 10.5, color: T.muted }}><Bell size={10} />{fmtTime12(t.reminderTime)}</span>}
                          {subtasks.length > 0 && <span style={{ fontSize: 10.5, color: T.muted }}>{doneSub}/{subtasks.length}</span>}
                          {t.recurrence && t.recurrence !== "none" && <Repeat size={11} color={T.muted} />}
                          {(t.tags || []).slice(0, 2).map(tag => (
                            <span key={tag} style={{ fontSize: 10, color: T.muted, background: T.surface2, padding: "1px 5px", borderRadius: 999 }}>{tag}</span>
                          ))}
                        </div>
                      </button>
                      {!t.done && (
                        <IconBtn title="Start focus session" onClick={() => setFocusTask(t)}><Timer size={14} color={T.coral} /></IconBtn>
                      )}
                      <IconBtn title="Delete task" danger onClick={() => remove(t.id)}><Trash2 size={13} /></IconBtn>
                    </div>
                  );
                })}
                {items.length === 0 && <div style={{ color: T.muted, fontSize: 12 }}>Nothing here.</div>}
              </div>
            </Panel>
          );
        })}
      </div>

      {showAdd && (
        <Modal title="New task" onClose={() => setShowAdd(false)}>
          <div className="space-y-3">
            <div>
              <Eyebrow>What needs doing?</Eyebrow>
              <Input autoFocus value={text} onChange={e => setText(e.target.value)} placeholder="e.g. Call the dentist" onKeyDown={e => e.key === "Enter" && addTaskFull()} />
            </div>
            <div>
              <Eyebrow>Priority quadrant</Eyebrow>
              <Select value={quadrant} onChange={e => setQuadrant(e.target.value)}>
                {QUADRANTS.map(q => <option key={q.id} value={q.id}>{q.label} — {q.sub}</option>)}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Eyebrow>Due date</Eyebrow>
                <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
              </div>
              <div>
                <Eyebrow>Reminder</Eyebrow>
                <Input type="time" value={reminderTime} onChange={e => setReminderTime(e.target.value)} />
              </div>
            </div>
            <div>
              <Eyebrow>Recurrence</Eyebrow>
              <Select value={recurrence} onChange={e => setRecurrence(e.target.value)}>
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </Select>
            </div>
            <div>
              <Eyebrow>Tags (comma separated)</Eyebrow>
              <Input value={tagsInput} onChange={e => setTagsInput(e.target.value)} placeholder="work, errand" />
            </div>
            <PrimaryBtn color={T.sky} onClick={addTaskFull} style={{ width: "100%", justifyContent: "center" }}>Add task</PrimaryBtn>
          </div>
        </Modal>
      )}

      {detailTask && (
        <TaskDetailDrawer task={detailTask} onClose={() => setDetailId(null)} onUpdate={updateTask} onDelete={remove} />
      )}

      {focusTask && (
        <PomodoroModal task={focusTask} onClose={() => setFocusTask(null)} />
      )}
    </div>
  );
}

/* ================= JOURNAL module ================= */

const MOODS = ["😞", "😕", "😐", "🙂", "😄"];

/* ================= DASHBOARD (daily briefing) ================= */

function Divider() {
  return <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${T.line}, transparent)`, margin: "18px 0" }} />;
}

function SectionLabel({ children, color = T.muted, icon: Icon }) {
  return (
    <div className="flex items-center gap-1.5 mb-3">
      {Icon && <Icon size={13} color={color} />}
      <div className="text-xs uppercase tracking-widest font-semibold" style={{ color, letterSpacing: "0.12em" }}>{children}</div>
    </div>
  );
}

function VitalStat({ icon: Icon, color, label, value, goal, suffix = "" }) {
  const pct = goal ? Math.min(1, value / goal) : 0;
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1">
        <Icon size={13} color={color} />
        <span className="text-xs" style={{ color: T.muted }}>{label}</span>
      </div>
      <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 17, color: T.text }}>
        {value}{suffix}{goal ? <span style={{ color: T.muted, fontSize: 13 }}> /{goal}{suffix}</span> : null}
      </div>
      {goal ? (
        <div className="h-1.5 rounded-full overflow-hidden mt-1.5" style={{ background: T.surface2 }}>
          <div style={{ width: `${pct * 100}%`, height: "100%", background: `linear-gradient(90deg, ${GRAD[color][0]}, ${GRAD[color][1]})` }} />
        </div>
      ) : null}
    </div>
  );
}

function FocusRow({ emoji, label, value, color, onCheck }) {
  if (onCheck) {
    return (
      <button onClick={onCheck} className="flex items-start gap-2.5 text-sm w-full text-left group">
        <Circle size={16} color={T.line} style={{ marginTop: 2, flexShrink: 0 }} className="group-hover:opacity-70" />
        <div className="flex-1">
          <span style={{ color, fontWeight: 600 }}>{label}: </span>
          <span style={{ color: T.text }}>{value}</span>
        </div>
      </button>
    );
  }
  return (
    <div className="flex items-start gap-2.5 text-sm">
      <span style={{ fontSize: 15, lineHeight: "20px" }}>{emoji}</span>
      <div className="flex-1">
        <span style={{ color, fontWeight: 600 }}>{label}: </span>
        <span style={{ color: T.text }}>{value}</span>
      </div>
    </div>
  );
}

// FIX: consumed calories/protein/fats are all derived from calorieLog
// entries (passed in as `consumed`/`proteinConsumed`/`fatsConsumed`) instead
// of separately-tracked vitals fields, so there's a single source of truth.
// Each logged meal now also carries protein/fat grams, and existing entries
// can be edited in place (not just deleted) via the pencil icon.
function MacroBar({ label, value, goal, color }) {
  const pct = goal ? Math.min(1, value / goal) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span style={{ color: T.muted }}>{label}</span>
        <span style={{ color: T.text, fontFamily: "JetBrains Mono, monospace" }}>{value}g / {goal}g</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: T.surface2 }}>
        <div style={{ width: `${pct * 100}%`, height: "100%", background: `linear-gradient(90deg, ${GRAD[color][0]}, ${GRAD[color][1]})` }} />
      </div>
    </div>
  );
}

function FuelGauge({ goal, consumed, proteinGoal, proteinConsumed, fatsGoal, fatsConsumed, entries, onAdd, onUpdate, onRemove }) {
  const [name, setName] = useState("");
  const [cals, setCals] = useState("");
  const [protein, setProtein] = useState("");
  const [fats, setFats] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({ name: "", calories: "", protein: "", fats: "" });

  const pct = goal ? Math.min(1, consumed / goal) : 0;
  const remaining = goal - consumed;

  const submit = () => {
    const n = parseInt(cals, 10);
    if (!n) return;
    onAdd({
      id: uid(),
      name: name.trim() || "Meal",
      calories: n,
      protein: parseFloat(protein) || 0,
      fats: parseFloat(fats) || 0,
    });
    setName(""); setCals(""); setProtein(""); setFats("");
  };

  const startEdit = (entry) => {
    setEditingId(entry.id);
    setEditDraft({
      name: entry.name,
      calories: String(entry.calories),
      protein: String(entry.protein || 0),
      fats: String(entry.fats || 0),
    });
  };

  const saveEdit = () => {
    const n = parseInt(editDraft.calories, 10);
    if (!n) return;
    onUpdate(editingId, {
      name: editDraft.name.trim() || "Meal",
      calories: n,
      protein: parseFloat(editDraft.protein) || 0,
      fats: parseFloat(editDraft.fats) || 0,
    });
    setEditingId(null);
  };

  return (
    <Panel style={{ padding: 20 }}>
      <Eyebrow color={T.gold}>Fuel Gauge</Eyebrow>
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 mt-1">
        <Ring pct={pct} color={T.gold} size={92} stroke={9} label="kcal" value={consumed} />
        <div className="flex-1 w-full">
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.text }}>
            {consumed}<span style={{ color: T.muted, fontSize: 14 }}> / {goal} kcal</span>
          </div>
          <div style={{ color: remaining >= 0 ? T.muted : T.coral, fontSize: 13, marginTop: 2 }}>
            {remaining >= 0 ? `${remaining} kcal remaining today` : `${Math.abs(remaining)} kcal over today`}
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <MacroBar label="Protein" value={proteinConsumed} goal={proteinGoal} color={T.coral} />
            <MacroBar label="Fats" value={fatsConsumed} goal={fatsGoal} color={T.sky} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        <Input placeholder="Meal (optional)" value={name} onChange={e => setName(e.target.value)} style={{ flex: "2 1 140px" }} onKeyDown={e => e.key === "Enter" && submit()} />
        <Input type="number" placeholder="kcal" value={cals} onChange={e => setCals(e.target.value)} style={{ flex: "1 1 70px" }} onKeyDown={e => e.key === "Enter" && submit()} />
        <Input type="number" placeholder="protein g" value={protein} onChange={e => setProtein(e.target.value)} style={{ flex: "1 1 80px" }} onKeyDown={e => e.key === "Enter" && submit()} />
        <Input type="number" placeholder="fat g" value={fats} onChange={e => setFats(e.target.value)} style={{ flex: "1 1 70px" }} onKeyDown={e => e.key === "Enter" && submit()} />
        <button aria-label="Add meal" onClick={submit} className="px-3 rounded-lg" style={{ background: T.surface2, color: T.gold, border: `1px solid ${T.line}` }}>
          <Plus size={16} />
        </button>
      </div>

      {entries.length > 0 ? (
        <div className="mt-3.5 space-y-2">
          {entries.map(e => (
            editingId === e.id ? (
              <div key={e.id} className="flex flex-wrap items-center gap-1.5 p-2 rounded-lg" style={{ background: T.surface2 }}>
                <Input value={editDraft.name} onChange={ev => setEditDraft({ ...editDraft, name: ev.target.value })} style={{ flex: "2 1 120px" }} />
                <Input type="number" value={editDraft.calories} onChange={ev => setEditDraft({ ...editDraft, calories: ev.target.value })} style={{ flex: "1 1 60px" }} placeholder="kcal" />
                <Input type="number" value={editDraft.protein} onChange={ev => setEditDraft({ ...editDraft, protein: ev.target.value })} style={{ flex: "1 1 70px" }} placeholder="protein g" />
                <Input type="number" value={editDraft.fats} onChange={ev => setEditDraft({ ...editDraft, fats: ev.target.value })} style={{ flex: "1 1 60px" }} placeholder="fat g" />
                <IconBtn title="Save changes" onClick={saveEdit}><Check size={15} color={T.teal} /></IconBtn>
                <IconBtn title="Cancel edit" danger onClick={() => setEditingId(null)}><X size={15} /></IconBtn>
              </div>
            ) : (
              <div key={e.id} className="flex items-center justify-between text-sm">
                <span style={{ color: T.text }}>{e.name}</span>
                <div className="flex items-center gap-1.5">
                  <span style={{ fontFamily: "JetBrains Mono, monospace", color: T.muted, fontSize: 12 }}>
                    {e.calories} kcal · {e.protein || 0}g P · {e.fats || 0}g F
                  </span>
                  <IconBtn title="Edit meal" onClick={() => startEdit(e)}><Edit3 size={13} /></IconBtn>
                  <IconBtn title="Remove meal" danger onClick={() => onRemove(e.id)}><Trash2 size={13} /></IconBtn>
                </div>
              </div>
            )
          ))}
        </div>
      ) : (
        <div style={{ color: T.muted, fontSize: 12.5, marginTop: 12 }}>Nothing logged yet today.</div>
      )}
    </Panel>
  );
}

function DashboardEditModal({ profile, setProfile, schedule, setSchedule, vitals, setVitals, onClose }) {
  const [name, setName] = useState(profile.name);
  const [v, setV] = useState(vitals);
  const [newTime, setNewTime] = useState("09:00");
  const [newLabel, setNewLabel] = useState("");
  const [sched, setSched] = useState(schedule);

  const addSchedItem = () => {
    if (!newLabel.trim()) return;
    setSched([...sched, { id: uid(), time: newTime, label: newLabel.trim() }].sort((a, b) => a.time.localeCompare(b.time)));
    setNewLabel("");
  };
  const removeSchedItem = (id) => setSched(sched.filter(s => s.id !== id));

  const save = () => {
    setProfile({ ...profile, name });
    setVitals(v);
    setSchedule(sched);
    onClose();
  };

  return (
    <Modal title="Edit today's briefing" onClose={onClose}>
      <div className="space-y-4" style={{ maxHeight: "65vh", overflowY: "auto" }}>
        <div>
          <Eyebrow>Your name</Eyebrow>
          <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Athul" />
        </div>

        <div>
          <Eyebrow>Schedule</Eyebrow>
          <div className="space-y-1.5 mb-2">
            {sched.map(s => (
              <div key={s.id} className="flex items-center gap-2 text-sm">
                <span style={{ color: T.muted, width: 68 }}>{fmtTime12(s.time)}</span>
                <span style={{ color: T.text, flex: 1 }}>{s.label}</span>
                <IconBtn title="Remove event" danger onClick={() => removeSchedItem(s.id)}><Trash2 size={13} /></IconBtn>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} style={{ width: 110 }} />
            <Input value={newLabel} onChange={e => setNewLabel(e.target.value)} placeholder="Event" onKeyDown={e => e.key === "Enter" && addSchedItem()} />
            <button aria-label="Add schedule item" onClick={addSchedItem} className="px-3 rounded-lg" style={{ background: T.surface2, color: T.sky, border: `1px solid ${T.line}` }}><Plus size={16} /></button>
          </div>
        </div>

        <div>
          <Eyebrow>Nutrition & activity</Eyebrow>
          <div className="grid grid-cols-2 gap-3">
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Calorie goal</div><Input type="number" value={v.caloriesGoal} onChange={e => setV({ ...v, caloriesGoal: +e.target.value })} /></div>
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Protein goal (g)</div><Input type="number" value={v.proteinGoal} onChange={e => setV({ ...v, proteinGoal: +e.target.value })} /></div>
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Fat goal (g)</div><Input type="number" value={v.fatsGoal} onChange={e => setV({ ...v, fatsGoal: +e.target.value })} /></div>
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Carb goal (g)</div><Input type="number" value={v.carbsGoal ?? 250} onChange={e => setV({ ...v, carbsGoal: +e.target.value })} /></div>
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Water goal (ml)</div><Input type="number" value={v.waterGoal ?? 2500} onChange={e => setV({ ...v, waterGoal: +e.target.value })} /></div>
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Steps</div><Input type="number" value={v.steps} onChange={e => setV({ ...v, steps: +e.target.value })} /></div>
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Steps goal</div><Input type="number" value={v.stepsGoal} onChange={e => setV({ ...v, stepsGoal: +e.target.value })} /></div>
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Sleep (hrs)</div><Input type="number" step="0.25" value={v.sleepHours} onChange={e => setV({ ...v, sleepHours: +e.target.value })} /></div>
            <div><div className="text-xs mb-1" style={{ color: T.muted }}>Sleep goal (hrs)</div><Input type="number" step="0.25" value={v.sleepGoal} onChange={e => setV({ ...v, sleepGoal: +e.target.value })} /></div>
          </div>
        </div>

        <div>
          <Eyebrow>Daily budget</Eyebrow>
          <Input type="number" value={v.dailyBudget} onChange={e => setV({ ...v, dailyBudget: +e.target.value })} />
        </div>

        <PrimaryBtn onClick={save} style={{ width: "100%", justifyContent: "center" }}>Save briefing</PrimaryBtn>
      </div>
    </Modal>
  );
}

/* ================= Dashboard widgets ================= */

function WidgetShell({ id, title, color, icon: Icon, draggable, onDragStart, onDragOver, onDrop, dimmed, highlight, children }) {
  return (
    <Panel
      style={{
        padding: 16,
        opacity: dimmed ? 0.4 : 1,
        borderColor: highlight ? `${color || T.brass}88` : undefined,
        boxShadow: highlight ? `0 0 0 1px ${color || T.brass}55, 0 18px 28px -20px rgba(0,0,0,0.75)` : undefined,
      }}
      draggable={draggable}
      onDragStart={() => onDragStart(id)}
      onDragOver={(e) => { e.preventDefault(); onDragOver && onDragOver(id); }}
      onDrop={() => onDrop(id)}
    >
      <div className="flex items-center gap-2 mb-3">
        {draggable && <GripVertical size={14} color={T.muted} style={{ cursor: "grab" }} />}
        {Icon && <Icon size={13} color={color || T.muted} />}
        <div className="text-xs uppercase tracking-widest font-semibold" style={{ color: color || T.muted, letterSpacing: "0.12em" }}>{title}</div>
      </div>
      {children}
    </Panel>
  );
}

function QuickActionsBar({ setTab, onQuickAdd }) {
  const actions = [
    { label: "Add Meal", icon: Utensils, color: T.gold, type: "meal" },
    { label: "Add Habit", icon: Flame, color: T.brass, type: "habit" },
    { label: "Log Expense", icon: Wallet, color: T.teal, type: "expense" },
    { label: "Add Task", icon: ListTodo, color: T.sky, type: "task" },
    { label: "Learn", icon: GraduationCap, color: T.violet, type: "learning" },
    { label: "Journal", icon: BookOpen, color: T.gold, type: "journal" },
    { label: "More", icon: Plus, color: T.muted, type: "goal" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
      {actions.map(a => {
        const Icon = a.icon;
        return (
          <button
            key={a.label}
            onClick={() => onQuickAdd(a.type)}
            className="flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-semibold transition-colors"
            style={{
              background: a.color + "18",
              color: a.color,
              border: `1px solid ${T.line}`,
              minHeight: 48,
            }}
          >
            <Icon size={15} />
            <span>{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const WEATHER_CODE_MAP = (code) => {
  if (code === 0) return { label: "Clear sky", icon: Sun, color: T.gold };
  if ([1, 2, 3].includes(code)) return { label: "Partly cloudy", icon: Cloud, color: T.muted };
  if ([45, 48].includes(code)) return { label: "Foggy", icon: Cloud, color: T.muted };
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return { label: "Rainy", icon: CloudRain, color: T.sky };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snowy", icon: CloudSnow, color: T.sky };
  return { label: "Mixed conditions", icon: Cloud, color: T.muted };
};

function WeatherWidget() {
  const [state, setState] = useState({ status: "loading", data: null, error: "" });

  useEffect(() => {
    if (!navigator.geolocation) {
      setState({ status: "error", data: null, error: "Location isn't available in this browser." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`);
          const json = await res.json();
          setState({ status: "ok", data: json, error: "" });
        } catch (e) {
          setState({ status: "error", data: null, error: "Couldn't reach the weather service." });
        }
      },
      () => setState({ status: "error", data: null, error: "Location permission denied — enable it to see local weather." })
    );
  }, []);

  if (state.status === "loading") {
    return <div style={{ color: T.muted, fontSize: 13 }}>Getting your local weather…</div>;
  }
  if (state.status === "error") {
    return (
      <div className="flex items-center gap-2 text-sm" style={{ color: T.muted }}>
        <MapPin size={14} /> {state.error}
      </div>
    );
  }
  const { current, daily } = state.data;
  const info = WEATHER_CODE_MAP(current.weather_code);
  const Icon = info.icon;
  return (
    <div className="flex items-center gap-4">
      <Icon size={36} color={info.color} />
      <div>
        <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 26, color: T.text }}>{Math.round(current.temperature_2m)}°</div>
        <div style={{ color: T.muted, fontSize: 12.5 }}>
          {info.label} · H:{Math.round(daily.temperature_2m_max[0])}° L:{Math.round(daily.temperature_2m_min[0])}°
        </div>
      </div>
    </div>
  );
}

function GlobalSearch({ habits, tasks, goals, tx, workouts, journal, calorieLog, setTab }) {
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    if (q.trim().length < 2) return [];
    const s = q.toLowerCase();
    const out = [];
    habits.forEach(h => h.name.toLowerCase().includes(s) && out.push({ text: h.name, group: "Habit", tab: "habits", color: T.brass }));
    tasks.forEach(t => t.text.toLowerCase().includes(s) && out.push({ text: t.text, group: "Task", tab: "tasks", color: T.sky }));
    goals.forEach(g => g.title.toLowerCase().includes(s) && out.push({ text: g.title, group: "Goal", tab: "goals", color: T.violet }));
    tx.forEach(t => (t.note || t.category).toLowerCase().includes(s) && out.push({ text: t.note || t.category, group: "Finance", tab: "finance", color: T.teal }));
    journal.forEach(j => j.text.toLowerCase().includes(s) && out.push({ text: j.text.slice(0, 60), group: "Journal", tab: "journal", color: T.gold }));
    calorieLog.forEach(c => c.name.toLowerCase().includes(s) && out.push({ text: `${c.name} · ${fmtDate(c.date)}`, group: "Nutrition", tab: "nutrition", color: T.gold }));
    return out.slice(0, 8);
  }, [q, habits, tasks, goals, tx, workouts, journal, calorieLog]);

  return (
    <div className="relative">
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: T.surface2, border: `1px solid ${T.line}` }}>
        <Search size={15} color={T.muted} />
        <input
          value={q} onChange={e => setQ(e.target.value)}
          placeholder="Search habits, tasks, goals, spending, meals…"
          className="flex-1 bg-transparent outline-none text-sm"
          style={{ color: T.text, fontFamily: "Inter, sans-serif" }}
        />
      </div>
      {results.length > 0 && (
        <div className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-20" style={{ background: T.surface2, border: `1px solid ${T.line}`, boxShadow: "0 12px 32px -8px rgba(0,0,0,0.5)" }}>
          {results.map((r, i) => (
            <button key={i} onClick={() => { setTab(r.tab); setQ(""); }} className="w-full flex items-center justify-between px-3 py-2 text-left text-sm"
              style={{ borderBottom: i < results.length - 1 ? `1px solid ${T.line}` : "none" }}>
              <span style={{ color: T.text }}>{r.text}</span>
              <span className="text-xs" style={{ color: r.color }}>{r.group}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SmartRemindersWidget({ reminders, notifPermission, onEnableNotifs }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div />
        <button onClick={onEnableNotifs} className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: notifPermission === "granted" ? T.teal : T.muted }}>
          {notifPermission === "granted" ? <BellRing size={13} /> : <BellOff size={13} />}
          {notifPermission === "granted" ? "Notifications on" : "Enable notifications"}
        </button>
      </div>
      {reminders.length === 0 ? (
        <div style={{ color: T.muted, fontSize: 13 }}>Nothing needs your attention right now.</div>
      ) : (
        <div className="space-y-2">
          {reminders.map((r, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <span style={{ width: 7, height: 7, borderRadius: 999, background: r.color, boxShadow: glow(r.color, 0.5), flexShrink: 0 }} />
              <span style={{ color: T.text }}>{r.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function WeeklyTrendChart({ scoreLog }) {
  const data = daysAgoArr(7).map(d => ({ date: fmtDate(d), score: scoreLog[d] ?? null }));
  return (
    <div style={{ height: 160 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke={T.line} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" stroke={T.muted} fontSize={11} tickLine={false} axisLine={false} />
          <YAxis domain={[0, 100]} stroke={T.muted} fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text }} />
          <Line type="monotone" dataKey="score" stroke={T.brass} strokeWidth={2} dot={{ r: 3 }} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function LifeScoreBreakdown({ categories }) {
  const rows = categories || [];
  if (rows.length === 0) return <div className="text-sm" style={{ color: T.muted }}>Add activity to start your Life Score.</div>;
  return (
    <div className="space-y-2.5">
      {rows.map(r => (
        <div key={r.label}>
          <div className="flex items-center justify-between text-xs mb-1">
            <span style={{ color: T.muted }}>{r.label} <span style={{ opacity: 0.6 }}>({r.weight}% weight)</span></span>
            <span style={{ color: T.text, fontFamily: "JetBrains Mono, monospace" }}>{Math.round(r.value)}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: T.surface2 }}>
            <div style={{ width: `${Math.max(0, Math.min(100, r.value))}%`, height: "100%", background: `linear-gradient(90deg, ${GRAD[r.color][0]}, ${GRAD[r.color][1]})` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ScorePieChart({ score, color }) {
  const data = [
    { name: "Achieved", value: Math.max(0, Math.min(100, score)) },
    { name: "Remaining", value: Math.max(0, 100 - score) },
  ];

  return (
    <div style={{ position: "relative", width: 108, height: 108, flexShrink: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" innerRadius={35} outerRadius={49} paddingAngle={2} startAngle={90} endAngle={-270}>
            <Cell fill={color} />
            <Cell fill={T.line} />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 18, fontWeight: 600, color: T.text }}>{score}</div>
      </div>
    </div>
  );
}

function StreakCalendar({ scoreLog }) {
  const days = daysAgoArr(35);
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const colorFor = (d) => {
    const s = scoreLog[d];
    if (s == null) return T.surface2;
    if (s >= 80) return T.teal;
    if (s >= 55) return T.gold;
    return T.coral;
  };
  return (
    <div>
      <div className="flex gap-1">
        {weeks.map((wk, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {wk.map(d => (
              <div key={d} title={`${d}: ${scoreLog[d] ?? "no data"}`}
                style={{ width: 13, height: 13, borderRadius: 3, background: colorFor(d), border: d === todayStr() ? `1px solid ${T.text}` : "none" }} />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 mt-2.5 text-xs" style={{ color: T.muted }}>
        <span className="flex items-center gap-1"><span style={{ width: 8, height: 8, borderRadius: 2, background: T.teal }} /> Great</span>
        <span className="flex items-center gap-1"><span style={{ width: 8, height: 8, borderRadius: 2, background: T.gold }} /> Okay</span>
        <span className="flex items-center gap-1"><span style={{ width: 8, height: 8, borderRadius: 2, background: T.coral }} /> Rough</span>
      </div>
    </div>
  );
}

function CalendarView({ tasks, journal }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() + monthOffset);
  const year = base.getFullYear(), month = base.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  const dateStr = (day) => `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const tasksOn = (day) => tasks.filter(t => t.dueDate === dateStr(day)).length;
  const journalOn = (day) => journal.some(j => j.date === dateStr(day));

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <IconBtn title="Previous month" onClick={() => setMonthOffset(m => m - 1)}><ChevronLeft size={16} /></IconBtn>
        <div className="text-sm font-semibold" style={{ color: T.text }}>{base.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</div>
        <IconBtn title="Next month" onClick={() => setMonthOffset(m => m + 1)}><ChevronRight size={16} /></IconBtn>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i} style={{ color: T.muted, fontSize: 10 }}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <div key={i} />;
          const isToday = dateStr(day) === todayStr();
          const dueCount = tasksOn(day);
          const hasJournal = journalOn(day);
          return (
            <div key={i} title={`${dueCount} task(s) due${hasJournal ? " · journal entry" : ""}`}
              className="flex flex-col items-center justify-center rounded-lg"
              style={{ aspectRatio: "1", background: isToday ? T.brass + "22" : T.surface2, border: isToday ? `1px solid ${T.brass}` : `1px solid transparent` }}>
              <span style={{ fontSize: 11, color: isToday ? T.brass : T.text }}>{day}</span>
              <div className="flex gap-0.5 mt-0.5">
                {dueCount > 0 && <span style={{ width: 4, height: 4, borderRadius: 999, background: T.coral }} />}
                {hasJournal && <span style={{ width: 4, height: 4, borderRadius: 999, background: T.gold }} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AchievementsWidget({ habits, tasks, journal, waterLog, vitals, nutritionScoreToday }) {
  const bestStreak = habits.reduce((max, h) => {
    let s = 0, d = new Date();
    while (h.completions[d.toISOString().slice(0, 10)]) { s++; d.setDate(d.getDate() - 1); }
    return Math.max(max, s);
  }, 0);
  const doneTasks = tasks.filter(t => t.done).length;
  const hydratedToday = (waterLog[todayStr()] || 0) >= (vitals.waterGoal || 2500);

  const badges = [
    { label: "7-Day Streak", desc: "Keep any habit going 7 days straight", unlocked: bestStreak >= 7, icon: Flame, color: T.brass },
    { label: "Task Machine", desc: "Complete 10 tasks", unlocked: doneTasks >= 10, icon: CheckCircle2, color: T.sky },
    { label: "Hydration Hero", desc: "Hit your water goal today", unlocked: hydratedToday, icon: Droplet, color: T.sky },
    { label: "Journal Keeper", desc: "Write 7 journal entries", unlocked: journal.length >= 7, icon: BookOpen, color: T.gold },
    { label: "Nutrition Pro", desc: "Score 80+ on Nutrition today", unlocked: nutritionScoreToday >= 80, icon: Utensils, color: T.coral },
    { label: "Habit Master", desc: "Reach a 30-day streak", unlocked: bestStreak >= 30, icon: Award, color: T.violet },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
      {badges.map(b => {
        const Icon = b.unlocked ? b.icon : Lock;
        return (
          <div key={b.label} className="flex flex-col items-center text-center gap-1.5 p-3 rounded-xl" style={{ background: T.surface2, border: `1px solid ${T.line}`, opacity: b.unlocked ? 1 : 0.5 }}>
            <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: b.unlocked ? b.color + "22" : T.line, boxShadow: b.unlocked ? glow(b.color, 0.4) : "none" }}>
              <Icon size={16} color={b.unlocked ? b.color : T.muted} />
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: b.unlocked ? T.text : T.muted }}>{b.label}</div>
            <div style={{ fontSize: 10, color: T.muted }}>{b.desc}</div>
          </div>
        );
      })}
    </div>
  );
}

function DashboardInsightStrip({ score, remaining, waterMl, waterGoal, focusText, nextText, tasksPending }) {
  const budgetTone = remaining >= 0 ? T.teal : T.coral;
  const hydrationPct = waterGoal ? Math.min(100, Math.round((waterMl / waterGoal) * 100)) : 0;
  const chips = [
    { label: "Score", value: `${score}/100`, color: T.teal, helper: "day pulse" },
    { label: "Budget", value: remaining >= 0 ? `${fmtMoney(remaining)} left` : `${fmtMoney(Math.abs(remaining))} over`, color: budgetTone, helper: "today" },
    { label: "Hydration", value: `${hydrationPct}%`, color: T.sky, helper: `${waterMl} / ${waterGoal || 2500} ml` },
    { label: "Focus", value: tasksPending ? `${tasksPending} open` : "Clear", color: T.brass, helper: focusText },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {chips.map((chip) => (
        <div key={chip.label} className="rounded-2xl p-3" style={{ background: T.surface2, border: `1px solid ${T.line}`, boxShadow: "0 10px 24px -18px rgba(0,0,0,0.7)" }}>
          <div className="flex items-center justify-between gap-2">
            <div style={{ fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase", color: T.muted }}>{chip.label}</div>
            <span className="rounded-full px-1.5 py-0.5" style={{ background: `${chip.color}20`, color: chip.color, fontSize: 9, fontWeight: 700 }}>{chip.helper}</span>
          </div>
          <div className="mt-2" style={{ color: chip.color, fontFamily: "JetBrains Mono, monospace", fontSize: 18, fontWeight: 700, lineHeight: 1.3 }}>{chip.value}</div>
        </div>
      ))}
    </div>
  );
}

function Dashboard({ habits, setHabits, goals, setGoals, tx, workouts, tasks, setTasks, journal, schedule, setSchedule, vitals, setVitals, profile, setProfile, scoreLog, setScoreLog, calorieLog, setCalorieLog, macroLog, waterLog, waterIntake, learningItems, people, setWaterLog, dashboardOrder, setDashboardOrder, hiddenWidgets, setHiddenWidgets, defaultDashboardLayout, setDefaultDashboardLayout, setTab, onQuickAdd }) {
  const today = todayStr();
  const [dashboardView, setDashboardView] = useState("day");  // "day" or "week"
  const [showEdit, setShowEdit] = useState(false);
  const [showAddSteps, setShowAddSteps] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingGoals, setOnboardingGoals] = useState({
    caloriesGoal: vitals.caloriesGoal || 2200,
    proteinGoal: vitals.proteinGoal || 150,
    waterGoal: vitals.waterGoal || 2500,
    stepsGoal: vitals.stepsGoal || 10000,
  });
  const [stepsToAdd, setStepsToAdd] = useState("");
  const [dragWidget, setDragWidget] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const [showWidgetManager, setShowWidgetManager] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [dashboardPreset, setDashboardPreset] = useState("day");
  const [notifPermission, setNotifPermission] = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");

  useEffect(() => {
    // Only show onboarding if this is a fresh app and goals are truly not set
    const hasNeverBeenConfigured = !vitals.caloriesGoal && vitals.caloriesGoal !== 0;  // undefined check
    setShowOnboarding(false);  // Disabled for now - too aggressive. User can edit goals in Settings
  }, [vitals]);

  // Quick-add task form (priority + recurrence) shown inside the Tasks widget.
  const [qtText, setQtText] = useState("");
  const [qtPriority, setQtPriority] = useState("Medium");
  const [qtRecurrence, setQtRecurrence] = useState("none");

  const addSteps = () => {
    const n = parseInt(stepsToAdd, 10);
    if (!n) return;
    setVitals({ ...vitals, steps: vitals.steps + n });
    setStepsToAdd(""); setShowAddSteps(false);
  };

  const nutritionStats = getNutritionStats(calorieLog, macroLog, today, vitals);
  const consumedToday = nutritionStats.calories;
  const proteinToday = Math.round(nutritionStats.protein);
  const fatsToday = Math.round(nutritionStats.fats);
  const carbsToday = Math.round(nutritionStats.carbs);

  // Weekly view calculations
  const week = daysAgoArr(7);
  const weeklyHabitStats = week.map(d => {
    const dayHabits = habits.filter(h => !h.archived && h.completions[d]);
    return { date: d, completed: dayHabits.length, total: habits.filter(h => !h.archived).length };
  });
  const weeklyTaskStats = week.map(d => {
    const dayTasks = tasks.filter(t => t.dueDate === d);
    const completed = dayTasks.filter(t => t.done).length;
    return { date: d, completed, total: dayTasks.length };
  });
  const weeklyCalories = week.map(d => {
    const meals = calorieLog.filter(c => c.date === d);
    return { date: d, calories: meals.reduce((s, m) => s + m.calories, 0) };
  });

  const addMeal = (entry) => setCalorieLog([{ ...entry, date: today }, ...calorieLog]);
  const updateMeal = (id, updates) => setCalorieLog(calorieLog.map(c => c.id === id ? { ...c, ...updates } : c));
  const removeMeal = (id) => setCalorieLog(calorieLog.filter(c => c.id !== id));
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const activeHabits = habits.filter(h => !h.archived);
  const habitStats = getHabitStats(habits, today);
  const taskStats = getTaskStats(tasks, today);
  const habitsDone = habitStats.completed;

  const habitStatus = (h) => {
    if (h.completions[today]) return "green";
    const warmThisWeek = week.some(d => h.completions[d]);
    return warmThisWeek ? "yellow" : "red";
  };
  const statusColor = { green: T.teal, yellow: T.gold, red: T.coral };

  const spentToday = tx.filter(t => t.type === "expense" && t.date === today).reduce((s, t) => s + t.amount, 0);
  const remaining = vitals.dailyBudget - spentToday;

  const pendingTasks = tasks.filter(t => !t.done);

  // Toggling a recurring task's completion spawns its next occurrence
  // instead of just disappearing — the original stays in history as done.
  const toggleTask = (id) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    const willBeDone = !task.done;
    let next = tasks.map(t => t.id === id ? { ...t, done: willBeDone } : t);
    if (willBeDone && task.recurrence && task.recurrence !== "none") {
      const addDays = RECURRENCE_DAYS[task.recurrence] || 1;
      const base = task.dueDate || today;
      next = [{ ...task, id: uid(), done: false, dueDate: shiftDate(base, addDays) }, ...next];
    }
    setTasks(next);
    if (task.goalId && task.updateGoalProgress && setGoals) {
      const progressDelta = willBeDone ? 5 : -5;
      setGoals(goals.map(goal => {
        if (goal.id !== task.goalId) return goal;
        const progress = Math.max(0, Math.min(100, (Number(goal.progress) || 0) + progressDelta));
        return { ...goal, progress, progressHistory: [...(goal.progressHistory || []).filter(entry => entry.date !== today), { date: today, progress }] };
      }));
    }
  };

  const addQuickTask = () => {
    if (!qtText.trim()) return;
    setTasks([{
      id: uid(), text: qtText.trim(), quadrant: QUICK_PRIORITY_TO_QUADRANT[qtPriority],
      done: false, dueDate: today, recurrence: qtRecurrence,
    }, ...tasks]);
    setQtText(""); setQtPriority("Medium"); setQtRecurrence("none");
  };

  const saveOnboarding = () => {
    setVitals({
      ...vitals,
      caloriesGoal: Number(onboardingGoals.caloriesGoal) || 2200,
      proteinGoal: Number(onboardingGoals.proteinGoal) || 150,
      waterGoal: Number(onboardingGoals.waterGoal) || 2500,
      stepsGoal: Number(onboardingGoals.stepsGoal) || 10000,
    });
    setShowOnboarding(false);
  };

  const scoreModel = useMemo(() => getAvailableLifeScore({ tasks, habits, goals, tx, calorieLog, macroLog, learningItems, journal, vitals, today }), [tasks, habits, goals, tx, calorieLog, macroLog, learningItems, journal, vitals, today]);
  const score = scoreModel.score;
  const scoreColor = score >= 80 ? T.teal : score >= 55 ? T.gold : T.coral;

  const yesterdayStr = useMemo(() => shiftDate(today, -1), [today]);
  useEffect(() => {
    if (scoreLog[today] !== score) setScoreLog({ ...scoreLog, [today]: score });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score]);
  const scoreDelta = scoreLog[yesterdayStr] != null ? score - scoreLog[yesterdayStr] : null;

  const focusTask = useMemo(() => {
    return tasks.find(t => !t.done && t.quadrant === "urgent-important") || pendingTasks[0] || null;
  }, [tasks, pendingTasks]);
  const focusHabit = useMemo(() => {
    if (focusTask) return null;
    return activeHabits.find(h => habitStatus(h) === "red") || null;
  }, [focusTask, activeHabits]);
  const highestImpact = focusTask
    ? `Finish "${focusTask.text}".`
    : focusHabit
      ? `${focusHabit.name}.`
      : (tasks.length || activeHabits.length)
        ? "You're clear — nothing urgent on deck."
        : "No focus items yet.";

  const riskText = useMemo(() => {
    const risks = [];
    const proteinLeft = vitals.proteinGoal - proteinToday;
    if (proteinLeft > 0) risks.push({ text: `Only ${proteinLeft}g protein left.`, severity: proteinLeft / vitals.proteinGoal });
    const stepsLeft = vitals.stepsGoal - vitals.steps;
    if (stepsLeft > 0) risks.push({ text: `${stepsLeft.toLocaleString()} steps short of your goal.`, severity: stepsLeft / vitals.stepsGoal });
    const calOver = consumedToday - vitals.caloriesGoal;
    if (calOver > 0) risks.push({ text: `${calOver} kcal over today's target.`, severity: calOver / vitals.caloriesGoal });
    if (!risks.length) return "Nothing flagged — you're on track.";
    risks.sort((a, b) => b.severity - a.severity);
    return risks[0].text;
  }, [vitals, consumedToday, proteinToday]);

  const dashboardInsights = useMemo(() => computeDashboardInsights({
    habits: activeHabits,
    tasks: tasks,
    tx: tx,
    vitals: vitals,
    today,
    waterMl: waterLog[today] || 0,
    waterGoal: vitals.waterGoal || 2500,
  }), [activeHabits, tasks, tx, vitals, today, waterLog]);

  const nutritionSummary = useMemo(() => {
    const caloriesLeft = Math.round((vitals.caloriesGoal || 0) - consumedToday);
    const proteinLeft = Math.round((vitals.proteinGoal || 0) - proteinToday);
    const carbsLeft = Math.round((vitals.carbsGoal || 250) - carbsToday);
    const fatsLeft = Math.round((vitals.fatsGoal || 70) - fatsToday);
    const waterLeft = Math.max(0, Math.round((vitals.waterGoal || 0) - (waterLog[today] || 0)));
    const waterUnit = vitals.waterUnit || "ml";
    const waterDisplay = waterUnit === "liters" ? (waterLeft / 1000).toFixed(1) : waterUnit === "cups" ? Math.round(waterLeft / 250) : waterLeft;
    const waterSuffix = waterUnit === "liters" ? "L" : waterUnit === "cups" ? "cups" : "ml";

    return [
      { label: "Calories", value: Math.abs(caloriesLeft), unit: "left", color: T.gold, direction: caloriesLeft >= 0 ? "left" : "over", suffix: " kcal" },
      { label: "Protein", value: Math.abs(proteinLeft), unit: proteinLeft >= 0 ? "left" : "over", color: T.coral, direction: proteinLeft >= 0 ? "left" : "over", suffix: "g" },
      { label: "Carbs", value: Math.abs(carbsLeft), unit: carbsLeft >= 0 ? "left" : "over", color: T.brass, direction: carbsLeft >= 0 ? "left" : "over", suffix: "g" },
      { label: "Fats", value: Math.abs(fatsLeft), unit: fatsLeft >= 0 ? "left" : "over", color: T.sky, direction: fatsLeft >= 0 ? "left" : "over", suffix: "g" },
      { label: "Water", value: waterDisplay, unit: waterSuffix, color: T.sky, direction: "left", suffix: "" },
    ];
  }, [consumedToday, proteinToday, carbsToday, fatsToday, vitals, waterLog, today]);

  const nextText = useMemo(() => {
    const now = new Date();
    const nowStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const upcoming = [...schedule].sort((a, b) => a.time.localeCompare(b.time)).find(s => s.time >= nowStr);
    if (!upcoming) return "Nothing else on the calendar today.";
    const [h, m] = upcoming.time.split(":").map(Number);
    const target = new Date(); target.setHours(h, m, 0, 0);
    const diffMin = Math.max(0, Math.round((target - now) / 60000));
    const when = diffMin === 0 ? "now" : diffMin < 60 ? `in ${diffMin} min` : `in ${Math.floor(diffMin / 60)}h${diffMin % 60 ? ` ${diffMin % 60}m` : ""}`;
    return `${upcoming.label} ${when}.`;
  }, [schedule]);

  const missionText = taskStats.total ? `${taskStats.completed}/${taskStats.total} tasks completed.` : "No tasks set yet.";
  const moneyText = remaining >= 0 ? `${fmtMoney(remaining)} left today.` : `${fmtMoney(Math.abs(remaining))} over budget today.`;
  const greetName = profile.name ? `, ${profile.name}` : "";
  const nutritionInsight = useMemo(() => {
    const waterRemaining = Math.max(0, (vitals.waterGoal || 2500) - (waterLog[today] || 0));
    const proteinRemaining = Math.max(0, (vitals.proteinGoal || 0) - proteinToday);
    if (proteinRemaining > 0 && proteinRemaining <= 30) return "Protein target is within reach.";
    if (waterRemaining <= 500) return "Water is slightly behind schedule.";
    if (consumedToday > (vitals.caloriesGoal || 2200)) return `${Math.round(consumedToday - (vitals.caloriesGoal || 2200))} kcal over today's target.`;
    if (consumedToday <= (vitals.caloriesGoal || 2200)) return "You are on track for today.";
    return "You are tracking well today.";
  }, [consumedToday, proteinToday, vitals, waterLog, today]);

  // Smart Reminders — derived alerts, independent of the Focus/Risk lines above.
  const waterMl = getWaterForDate(today, waterLog, waterIntake);
  const dashboardOverview = useMemo(() => getDashboardOverview({ today, habits, tasks, goals, tx, calorieLog, macroLog, waterLog, waterIntake, learningItems, journal, people }), [today, habits, tasks, goals, tx, calorieLog, macroLog, waterLog, waterIntake, learningItems, journal, people]);
  const weeklyReview = useMemo(() => getWeeklyReview({ today, habits, tasks, goals, tx, calorieLog, macroLog, learningItems, journal }), [today, habits, tasks, goals, tx, calorieLog, macroLog, learningItems, journal]);
  const dashboardPriorities = useMemo(() => {
    const priorities = [];
    const overdue = tasks.filter(task => !task.done && task.dueDate && task.dueDate < today);
    if (overdue.length) priorities.push({ text: `${overdue.length} overdue task${overdue.length === 1 ? "" : "s"} need attention.`, tab: "tasks", color: T.coral });
    const incompleteHabit = activeHabits.find(habit => !habit.completions[today]);
    if (incompleteHabit) priorities.push({ text: `Complete ${incompleteHabit.name}.`, tab: "habits", color: T.brass });
    if (vitals.dailyBudget > 0 && remaining > vitals.dailyBudget * 0.8) priorities.push({ text: "Most of today's budget is still available.", tab: "finance", color: T.teal });
    if (dashboardOverview.goals.averageProgress != null && dashboardOverview.goals.averageProgress < 30) priorities.push({ text: "Review your lowest-progress goal.", tab: "goals", color: T.violet });
    if (dashboardOverview.learning.minutes === 0 && learningItems.length) priorities.push({ text: "No learning time logged today.", tab: "learning", color: T.sky });
    if (dashboardOverview.relationshipFollowUps.length) priorities.push({ text: `${dashboardOverview.relationshipFollowUps.length} relationship follow-up${dashboardOverview.relationshipFollowUps.length === 1 ? "" : "s"} due.`, tab: "relationships", color: T.coral });
              <div><div className="text-xs" style={{ color: T.muted }}>Network</div><div className="font-mono text-sm" style={{ color: dashboardOverview.relationshipFollowUps.length ? T.coral : T.text }}>{dashboardOverview.relationshipFollowUps.length ? `${dashboardOverview.relationshipFollowUps.length} follow-up${dashboardOverview.relationshipFollowUps.length === 1 ? "" : "s"} due` : dashboardOverview.upcomingRelationship ? dashboardOverview.upcomingRelationship.label : "Nothing upcoming"}</div></div>
                      learningItems={learningItems}
    return priorities.slice(0, 4);
  }, [tasks, today, activeHabits, vitals, remaining, dashboardOverview, learningItems.length]);
  const smartReminders = useMemo(() => {
    const list = [];
    const overdue = tasks.filter(t => !t.done && t.dueDate && t.dueDate < today);
    if (overdue.length) list.push({ text: `${overdue.length} task${overdue.length > 1 ? "s" : ""} overdue.`, color: T.coral });
    const dueToday = tasks.filter(t => !t.done && t.dueDate === today);
    if (dueToday.length) list.push({ text: `${dueToday.length} task${dueToday.length > 1 ? "s" : ""} due today.`, color: T.gold });
    if (hour >= 15 && waterMl < (vitals.waterGoal || 2500) * 0.5) list.push({ text: "You're behind on water for this time of day.", color: T.sky });
    if (hour >= 18 && remaining < 0) list.push({ text: "You've gone over your daily budget.", color: T.coral });
    activeHabits.forEach(h => {
      if (!h.reminderTime || h.completions[today]) return;
      if (h.reminderTime <= `${String(hour).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`) {
        list.push({ text: `Reminder: ${h.name}.`, color: T.brass });
      }
    });
    return list;
  }, [tasks, waterMl, remaining, activeHabits, hour]);

  useEffect(() => {
    if (notifPermission !== "granted" || smartReminders.length === 0) return;
    const key = `lifeos:notified:${today}`;
    const already = new Set(JSON.parse(sessionStorage.getItem(key) || "[]"));
    smartReminders.forEach(r => {
      if (already.has(r.text)) return;
      new Notification("LifeOS", { body: r.text });
      already.add(r.text);
    });
    sessionStorage.setItem(key, JSON.stringify([...already]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smartReminders, notifPermission]);

  const enableNotifs = () => {
    if (typeof Notification === "undefined") return;
    Notification.requestPermission().then(setNotifPermission);
  };

  // Simplified nutrition score (mirrors the Nutrition tab's formula) so the
  // Achievements widget can check "Nutrition Pro" without importing that module.
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const nutritionScoreToday = Math.round(
    clamp01(1 - Math.abs(consumedToday - vitals.caloriesGoal) / vitals.caloriesGoal) * 30 +
    clamp01(proteinToday / vitals.proteinGoal) * 25 +
    clamp01(1 - Math.abs(carbsToday - (vitals.carbsGoal || 250)) / (vitals.carbsGoal || 250)) * 15 +
    clamp01(1 - Math.abs(fatsToday - vitals.fatsGoal) / vitals.fatsGoal) * 10 +
    clamp01(waterMl / (vitals.waterGoal || 2500)) * 20
  );

  const toggleWidgetVisibility = (widgetId) => {
    const currentlyHidden = hiddenWidgets.includes(widgetId);
    if (currentlyHidden) {
      setHiddenWidgets(prev => prev.filter(id => id !== widgetId));
      setDashboardOrder(prev => reconcileWidgetOrder(prev.includes(widgetId) ? prev : [...prev, widgetId]));
    } else {
      setHiddenWidgets(prev => [...prev, widgetId]);
    }
  };

  const dashboardLayout = useDashboardLayout({ dashboardOrder, hiddenWidgets, defaultDashboardLayout });
  const order = dashboardLayout.order;
  const focusLayout = dashboardLayout.focusLayout;
  const isMobile = dashboardLayout.isMobile;
  const presetVisible = DASHBOARD_PRESETS[dashboardPreset]?.visible || DASHBOARD_PRESETS.day.visible;
  const displayOrder = focusMode
    ? focusLayout
    : (isMobile ? presetVisible.filter(id => WIDGET_DEFS[id] && !hiddenWidgets.includes(id)) : order.filter(id => WIDGET_DEFS[id] && !hiddenWidgets.includes(id)));

  const applyPreset = (presetName) => {
    const next = applyDashboardPreset(presetName, hiddenWidgets, dashboardOrder);
    setDashboardPreset(presetName);
    setDashboardOrder(next.order);
    setHiddenWidgets(next.hidden);
  };

  const saveCurrentLayoutAsDefault = () => {
    const nextLayout = dashboardLayout.saveCurrentLayoutAsDefault();
    setDefaultDashboardLayout(nextLayout);
  };

  const applyDefaultLayout = () => {
    const { nextOrder, nextHidden } = dashboardLayout.applyDefaultLayout();
    setDashboardOrder(nextOrder);
    setHiddenWidgets(nextHidden);
  };

  const moveWidget = (targetId) => {
    if (!dragWidget || dragWidget === targetId) return;
    const list = [...order];
    const from = list.indexOf(dragWidget), to = list.indexOf(targetId);
    if (from === -1 || to === -1) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    setDashboardOrder(list);
    setDragWidget(null);
    setDragOverId(null);
  };

  const widgetContent = {
    score: (
      <div>
        <div className="flex items-center gap-5 mb-4">
          <ScorePieChart score={score} color={scoreColor} />
          <div>
            <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.text }}>
              {score}<span style={{ color: T.muted, fontSize: 14 }}>/100</span>
              {scoreDelta != null && scoreDelta !== 0 && (
                <span style={{ fontSize: 13, marginLeft: 8, color: scoreDelta > 0 ? T.teal : T.coral }}>{scoreDelta > 0 ? "+" : ""}{scoreDelta}</span>
              )}
            </div>
            <div style={{ color: T.muted, fontSize: 12 }}>vs. yesterday</div>
          </div>
        </div>
        <LifeScoreBreakdown categories={scoreModel.categories} />
      </div>
    ),
    focus: (
      <div className="space-y-2.5">
        <FocusRow emoji="🔥" label="Highest Impact" value={highestImpact} color={T.coral}
          onCheck={focusTask ? () => toggleTask(focusTask.id) : focusHabit ? () => {
            const c = { ...focusHabit.completions };
            if (c[today]) delete c[today]; else c[today] = true;
            setHabits(habits.map(x => x.id === focusHabit.id ? { ...x, completions: c } : x));
          } : undefined} />
        <FocusRow emoji="⚠️" label="Risk" value={riskText} color={T.gold} />
        <FocusRow emoji="💰" label="Money" value={moneyText} color={T.teal} />
        <FocusRow emoji="📅" label="Next" value={nextText} color={T.sky} />
        <FocusRow emoji="🎯" label="Mission" value={missionText} color={T.violet} />
      </div>
    ),
    schedule: (
      <div className="space-y-2">
        {schedule.length === 0 && <div style={{ color: T.muted, fontSize: 13 }}>Nothing scheduled — add your day via the edit icon.</div>}
        {schedule.map(s => (
          <div key={s.id} className="flex items-center gap-3 text-sm">
            <span style={{ fontFamily: "JetBrains Mono, monospace", color: T.sky, width: 76, fontSize: 12.5 }}>{fmtTime12(s.time)}</span>
            <span style={{ color: T.text }}>{s.label}</span>
          </div>
        ))}
      </div>
    ),
    tasks: (
      <div>
        <div className="flex gap-1.5 mb-3">
          <Input value={qtText} onChange={e => setQtText(e.target.value)} placeholder="Quick add a task…" onKeyDown={e => e.key === "Enter" && addQuickTask()} style={{ flex: "2 1 100px" }} />
          <Select value={qtPriority} onChange={e => setQtPriority(e.target.value)} style={{ flex: "1 1 70px" }}>
            {["High", "Medium", "Low"].map(p => <option key={p}>{p}</option>)}
          </Select>
          <Select value={qtRecurrence} onChange={e => setQtRecurrence(e.target.value)} style={{ flex: "1 1 70px" }}>
            <option value="none">One-time</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </Select>
          <button onClick={addQuickTask} className="px-3 rounded-lg" style={{ background: T.surface2, color: T.sky, border: `1px solid ${T.line}` }}><Plus size={16} /></button>
        </div>
        <div className="space-y-2">
          {pendingTasks.slice(0, 6).map(t => {
            const pr = PRIORITY_MAP[t.quadrant] || PRIORITY_MAP["not_urgent-not_important"];
            return (
              <button key={t.id} onClick={() => toggleTask(t.id)} className="flex items-center gap-2.5 text-sm w-full text-left">
                <Circle size={16} color={T.line} />
                <span style={{ width: 6, height: 6, borderRadius: 999, background: pr.color, flexShrink: 0 }} />
                <span style={{ color: T.text, flex: 1 }}>{t.text}</span>
                {t.recurrence && t.recurrence !== "none" && <Repeat size={12} color={T.muted} />}
              </button>
            );
          })}
          {pendingTasks.length === 0 && (
            <div className="rounded-xl border px-3 py-2" style={{ color: T.muted, fontSize: 13, background: `${T.teal}10`, borderColor: T.line }}>
              <div>All tasks done — nice.</div>
              <button onClick={() => setTab("tasks")} className="mt-2 text-xs font-semibold" style={{ color: T.teal }}>Open planner</button>
            </div>
          )}
        </div>
      </div>
    ),
    habits: (
      <div className="grid grid-cols-2 gap-2">
        {activeHabits.map(h => {
          const st = habitStatus(h);
          const doneToday = st === "green";
          return (
            <button key={h.id} onClick={() => {
              const c = { ...h.completions };
              if (c[today]) delete c[today]; else c[today] = true;
              setHabits(habits.map(x => x.id === h.id ? { ...x, completions: c } : x));
            }} className="flex items-center gap-2 text-sm">
              {doneToday
                ? <CheckCircle2 size={18} color={statusColor.green} fill={statusColor.green + "33"} />
                : <Circle size={18} color={statusColor[st]} />}
              <span style={{ color: doneToday ? T.muted : T.text, textDecoration: doneToday ? "line-through" : "none" }}>{h.icon} {h.name}</span>
            </button>
          );
        })}
        {activeHabits.length === 0 && (
          <div className="col-span-2 rounded-xl border px-3 py-2" style={{ color: T.muted, fontSize: 13, background: `${T.gold}10`, borderColor: T.line }}>
            No habits active yet. Add a routine to start your momentum.
          </div>
        )}
      </div>
    ),
    finance: (
      <div className="grid grid-cols-2 gap-4">
        {vitals.dailyBudget > 0 ? (
          <>
            <div>
              <div className="text-xs mb-1" style={{ color: T.muted }}>Spent today</div>
              <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 19, color: T.coral }}>{fmtMoney(spentToday)}</div>
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: T.muted }}>Remaining</div>
              <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 19, color: remaining >= 0 ? T.teal : T.coral }}>{fmtMoney(remaining)}</div>
            </div>
          </>
        ) : (
          <div className="col-span-2 text-sm" style={{ color: T.muted }}>Set a daily budget in Finance settings to unlock this summary.</div>
        )}
      </div>
    ),
    goals: (
      <div className="space-y-3">
        {goals.map(g => (
          <div key={g.id}>
            <div className="flex items-center justify-between text-sm mb-1">
              <span style={{ color: T.text }}>{g.title}</span>
              <span style={{ fontFamily: "JetBrains Mono, monospace", color: T.muted, fontSize: 12.5 }}>{g.progress}%</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: T.surface2 }}>
              <div style={{ width: `${g.progress}%`, height: "100%", background: `linear-gradient(90deg, ${GRAD[T.violet][0]}, ${GRAD[T.violet][1]})` }} />
            </div>
          </div>
        ))}
        {goals.length === 0 && <div style={{ color: T.muted, fontSize: 13 }}>No active goals yet.</div>}
      </div>
    ),
    weeklyTrend: <WeeklyTrendChart scoreLog={scoreLog} />,
    streakCalendar: <StreakCalendar scoreLog={scoreLog} />,
    calendarView: <CalendarView tasks={tasks} journal={journal} />,
    achievements: <AchievementsWidget habits={habits} tasks={tasks} journal={journal} waterLog={waterLog} vitals={vitals} nutritionScoreToday={nutritionScoreToday} />,
  };

  const widgetMeta = {
    score: { title: "Today's Score & Breakdown", icon: Sparkles, color: scoreColor, viewAll: null },
    focus: { title: "Today's Focus", icon: Sparkles, color: T.brass, viewAll: null },
    schedule: { title: "Today's Schedule", icon: Calendar, color: T.sky, viewAll: null },
    tasks: { title: "Tasks", icon: ListTodo, color: T.sky, viewAll: "tasks" },
    habits: { title: "Habits", icon: Flame, color: T.brass, viewAll: "habits" },
    finance: { title: "Finance", icon: Wallet, color: T.teal, viewAll: null },
    goals: { title: "Goal Progress", icon: Target, color: T.violet, viewAll: "goals" },
    weeklyTrend: { title: "Weekly Trend", icon: TrendingUp, color: T.brass, viewAll: null },
    streakCalendar: { title: "Streak Calendar", icon: Flame, color: T.gold, viewAll: null },
    calendarView: { title: "Calendar View", icon: Calendar, color: T.violet, viewAll: null },
    achievements: { title: "Achievements", icon: Award, color: T.violet, viewAll: null },
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <Eyebrow color={T.brass}>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</Eyebrow>
          <h1 style={{ fontFamily: "Fraunces, serif", fontSize: 28, color: T.text }}>{timeGreeting}{greetName} 👋</h1>
        </div>
        <div className="flex gap-2 items-center flex-wrap justify-end">
          <button
            onClick={() => setFocusMode(f => !f)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{ background: focusMode ? `${T.brass}26` : T.surface2, color: focusMode ? T.brass : T.text, border: `1px solid ${T.line}` }}
          >
            {focusMode ? "Exit focus" : "Focus mode"}
          </button>
          <button
            onClick={() => setShowWidgetManager(true)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{ background: T.surface2, color: T.text, border: `1px solid ${T.line}` }}
          >
            Manage widgets
          </button>
          <div className="flex gap-1 rounded-lg p-1 flex-wrap" style={{ background: T.surface2 }}>
            {Object.entries(DASHBOARD_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                onClick={() => applyPreset(key)}
                className="px-2.5 py-1.5 rounded text-xs font-600 transition-all duration-200"
                style={{
                  background: dashboardPreset === key ? T.brass : "transparent",
                  color: dashboardPreset === key ? "#14161C" : T.muted,
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <IconBtn title="Edit today's briefing" onClick={() => setShowEdit(true)}><Edit3 size={18} /></IconBtn>
        </div>
      </div>

      {dashboardView === "week" && (
        <Panel style={{ padding: 16, animation: "fadeIn 0.3s ease-out" }}>
          <Eyebrow color={T.gold}>Weekly Overview</Eyebrow>
          <div className="grid grid-cols-7 gap-2 mt-4">
            {weeklyHabitStats.map((stat, i) => {
              const d = new Date(stat.date);
              const dayName = d.toLocaleDateString(undefined, { weekday: "short" });
              const pct = stat.total > 0 ? (stat.completed / stat.total) * 100 : 0;
              return (
                <div key={stat.date} className="text-center">
                  <div style={{ fontSize: 11, color: T.muted, marginBottom: 6 }}>{dayName}</div>
                  <div className="h-16 rounded-lg flex items-center justify-center" style={{ background: T.surface2, border: `1px solid ${T.line}`, position: "relative" }}>
                    <div className="absolute inset-0 rounded-lg" style={{
                      background: `linear-gradient(180deg, ${GRAD[T.teal][0]}, ${GRAD[T.teal][1]})`,
                      opacity: pct / 100,
                      transition: "opacity 0.4s ease-out",
                    }} />
                    <div style={{ position: "relative", textAlign: "center", fontSize: 13, fontWeight: 600, color: T.text }}>
                      {stat.completed}/{stat.total}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 pt-6" style={{ borderTop: `1px solid ${T.line}` }}>
            <Eyebrow color={T.sky} className="mb-3">Calories</Eyebrow>
            <div className="grid grid-cols-7 gap-2">
              {weeklyCalories.map(stat => {
                const d = new Date(stat.date);
                const dayName = d.toLocaleDateString(undefined, { weekday: "short" });
                const goal = vitals.caloriesGoal || 2200;
                const pct = Math.min(100, (stat.calories / goal) * 100);
                return (
                  <div key={stat.date} className="text-center">
                    <div style={{ fontSize: 11, color: T.muted, marginBottom: 4 }}>{dayName}</div>
                    <div className="h-12 rounded-lg flex items-end justify-center" style={{ background: T.surface2, border: `1px solid ${T.line}` }}>
                      <div className="w-full rounded-b-md transition-all duration-300" style={{
                        height: `${pct}%`,
                        background: pct > 100 ? T.coral : pct > 80 ? T.gold : T.teal,
                      }} />
                    </div>
                    <div style={{ fontSize: 10, color: T.muted, marginTop: 3 }}>{Math.round(stat.calories)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </Panel>
      )}

      {dashboardView === "day" && (
        <>
          <DashboardInsightStrip
        score={score}
        remaining={remaining}
        waterMl={waterMl}
        waterGoal={vitals.waterGoal || 2500}
        focusText={highestImpact}
        nextText={nextText}
        tasksPending={pendingTasks.length}
      />

      <QuickActionsBar setTab={setTab} onQuickAdd={onQuickAdd} />
      <Panel style={{ padding: 16 }}>
        <div className="flex items-center justify-between mb-3">
          <Eyebrow color={T.brass}>Today overview</Eyebrow>
          <span className="text-xs" style={{ color: T.muted }}>Live from every module</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div><div className="text-xs" style={{ color: T.muted }}>Tasks</div><div className="font-mono text-sm" style={{ color: T.text }}>{dashboardOverview.tasks.completed} done / {dashboardOverview.tasks.remaining} open</div></div>
          <div><div className="text-xs" style={{ color: T.muted }}>Habits</div><div className="font-mono text-sm" style={{ color: T.text }}>{dashboardOverview.habits.completed}/{dashboardOverview.habits.total} complete</div></div>
          <div><div className="text-xs" style={{ color: T.muted }}>Goals</div><div className="font-mono text-sm" style={{ color: T.text }}>{dashboardOverview.goals.averageProgress == null ? "No goals yet" : `${dashboardOverview.goals.averageProgress}% average`}</div></div>
          <div><div className="text-xs" style={{ color: T.muted }}>Learning</div><div className="font-mono text-sm" style={{ color: T.text }}>{dashboardOverview.learning.minutes ? `${dashboardOverview.learning.minutes}m today` : "No study yet"}</div></div>
          <div><div className="text-xs" style={{ color: T.muted }}>Spending</div><div className="font-mono text-sm" style={{ color: dashboardOverview.finance.spentToday ? T.coral : T.text }}>{fmtMoney(dashboardOverview.finance.spentToday)}</div></div>
          <div><div className="text-xs" style={{ color: T.muted }}>Calories</div><div className="font-mono text-sm" style={{ color: dashboardOverview.nutrition.calories ? T.gold : T.text }}>{dashboardOverview.nutrition.calories ? `${dashboardOverview.nutrition.calories} kcal` : "No meals yet"}</div></div>
          <div><div className="text-xs" style={{ color: T.muted }}>Journal</div><div className="font-mono text-sm" style={{ color: T.text }}>{dashboardOverview.journal.hasEntry ? `Mood ${dashboardOverview.journal.mood}/5` : "No entry yet"}</div></div>
          <div><div className="text-xs" style={{ color: T.muted }}>Network</div><div className="font-mono text-sm" style={{ color: T.text }}>{dashboardOverview.upcomingRelationship ? dashboardOverview.upcomingRelationship.label : "Nothing upcoming"}</div></div>
        </div>
      </Panel>
      <Panel style={{ padding: 16 }}>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <Eyebrow color={T.coral}>Today's priorities</Eyebrow>
            <div className="mt-2 space-y-2">
              {dashboardPriorities.length ? dashboardPriorities.map(priority => <button key={priority.text} onClick={() => setTab(priority.tab)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm" style={{ background: `${priority.color}12`, color: T.text, border: `1px solid ${T.line}` }}><span style={{ width: 6, height: 6, borderRadius: 999, background: priority.color }} />{priority.text}<span className="ml-auto text-xs" style={{ color: priority.color }}>Open</span></button>) : <div className="text-sm" style={{ color: T.muted }}>Nothing urgent from your current data.</div>}
            </div>
          </div>
          <div>
            <Eyebrow color={T.violet}>Insights</Eyebrow>
            <div className="mt-2 space-y-2 text-sm" style={{ color: T.muted }}>
              <div>{dashboardOverview.tasks.remaining ? `${Math.round((dashboardOverview.tasks.completed / Math.max(tasks.length, 1)) * 100)}% of tasks are complete.` : "No tasks logged yet."}</div>
              <div>{dashboardOverview.habits.total ? `${Math.round((dashboardOverview.habits.completed / dashboardOverview.habits.total) * 100)}% of active habits are complete today.` : "No active habits yet."}</div>
              <div>{dashboardOverview.learning.minutes ? `${dashboardOverview.learning.minutes} minutes studied today.` : "No learning session logged today."}</div>
              {weeklyReview.bestArea && <div>This week's strongest area is {weeklyReview.bestArea}.</div>}
            </div>
          </div>
        </div>
      </Panel>
      <GlobalSearch habits={habits} tasks={tasks} goals={goals} tx={tx} workouts={workouts} journal={journal} calorieLog={calorieLog} setTab={setTab} />

      <Panel style={{ padding: 16 }}>
        <div className="flex items-center justify-between mb-3">
          <Eyebrow color={T.gold}>Today</Eyebrow>
          <div style={{ fontSize: 11, color: T.muted }}>Remaining</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {nutritionSummary.map(item => (
            <div key={item.label} className="rounded-xl p-3" style={{ background: T.surface2, border: `1px solid ${T.line}` }}>
              <div style={{ fontSize: 10, color: T.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>{item.label}</div>
              <div className="mt-1" style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 18, color: item.color, fontWeight: 700 }}>
                {item.direction === "over" ? "-" : ""}{item.value}{item.suffix}
              </div>
              <div style={{ fontSize: 10, color: T.muted, marginTop: 2 }}>{item.direction === "over" ? "over target" : item.unit}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-lg px-3 py-2 text-xs" style={{ background: `${T.teal}12`, color: T.teal, border: `1px solid ${T.line}` }}>
          {nutritionInsight}
        </div>
      </Panel>

      <div className="grid md:grid-cols-2 gap-4">
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.sky}>Local Weather</Eyebrow>
          <WeatherWidget />
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.gold}>Smart Reminders</Eyebrow>
          <SmartRemindersWidget reminders={smartReminders} notifPermission={notifPermission} onEnableNotifs={enableNotifs} />
        </Panel>
      </div>

      <div className="text-xs px-1" style={{ color: T.muted }}>
        {focusMode ? "Focus mode is on — only the essentials are visible." : "Drag the grip handle on any card below to reorder your dashboard."}
      </div>

      <div className="space-y-4">
        {displayOrder.map(id => {
          const meta = widgetMeta[id];
          return (
            <WidgetShell
              key={id} id={id} title={meta.title} color={meta.color} icon={meta.icon}
              draggable
              onDragStart={setDragWidget}
              onDragOver={(e) => { e.preventDefault(); setDragOverId(id); }}
              onDragLeave={() => setDragOverId(null)}
              onDrop={moveWidget}
              dimmed={dragWidget === id}
              highlight={dragOverId === id}
            >
              {widgetContent[id]}
              {meta.viewAll && (
                <button onClick={() => setTab(meta.viewAll)} className="mt-3 text-xs" style={{ color: T.muted }}>View all →</button>
              )}
            </WidgetShell>
          );
        })}
      </div>

      {showWidgetManager && (
        <DashboardWidgetManager
          hiddenWidgets={hiddenWidgets}
          onToggle={toggleWidgetVisibility}
          onClose={() => setShowWidgetManager(false)}
          onSetDefault={saveCurrentLayoutAsDefault}
          onResetDefault={applyDefaultLayout}
          onShowAll={() => setHiddenWidgets([])}
          defaultLayout={defaultDashboardLayout}
        />
      )}

      {showOnboarding && (
        <Modal title="Set your default goals" onClose={() => setShowOnboarding(false)}>
          <div className="space-y-4">
            <div style={{ color: T.muted, fontSize: 12 }}>
              These defaults will make the app feel faster on every future check-in.
            </div>
            <div>
              <Eyebrow>Daily calories</Eyebrow>
              <Input type="number" value={onboardingGoals.caloriesGoal} onChange={e => setOnboardingGoals({ ...onboardingGoals, caloriesGoal: +e.target.value || 0 })} />
            </div>
            <div>
              <Eyebrow>Protein goal (g)</Eyebrow>
              <Input type="number" value={onboardingGoals.proteinGoal} onChange={e => setOnboardingGoals({ ...onboardingGoals, proteinGoal: +e.target.value || 0 })} />
            </div>
            <div>
              <Eyebrow>Water goal (ml)</Eyebrow>
              <Input type="number" value={onboardingGoals.waterGoal} onChange={e => setOnboardingGoals({ ...onboardingGoals, waterGoal: +e.target.value || 0 })} />
            </div>
            <div>
              <Eyebrow>Steps goal</Eyebrow>
              <Input type="number" value={onboardingGoals.stepsGoal} onChange={e => setOnboardingGoals({ ...onboardingGoals, stepsGoal: +e.target.value || 0 })} />
            </div>
            <PrimaryBtn color={T.gold} onClick={saveOnboarding} style={{ width: "100%", justifyContent: "center" }}>Save defaults</PrimaryBtn>
          </div>
        </Modal>
      )}

      {showAddSteps && (
        <Modal title="Add steps" onClose={() => setShowAddSteps(false)}>
          <div className="space-y-3">
            <Eyebrow>Steps to add</Eyebrow>
            <Input autoFocus type="number" value={stepsToAdd} onChange={e => setStepsToAdd(e.target.value)} placeholder="e.g. 1000" onKeyDown={e => e.key === "Enter" && addSteps()} />
            <PrimaryBtn color={T.sky} onClick={addSteps} style={{ width: "100%", justifyContent: "center" }}>Add</PrimaryBtn>
          </div>
        </Modal>
      )}

      {showEdit && (
        <DashboardEditModal profile={profile} setProfile={setProfile} schedule={schedule} setSchedule={setSchedule} vitals={vitals} setVitals={setVitals} onClose={() => setShowEdit(false)} />
      )}
        </>
      )}
    </div>
  );
}

/* ================= NUTRITION module ================= */
/* Apple Health rings + MacroFactor-style daily macro tracking, layered on
   top of the same instrument-panel primitives used everywhere else:
   Panel / Ring / Eyebrow / PrimaryBtn / Modal. Nothing here introduces a
   new visual language — it's the existing tokens applied to a deeper,
   dedicated nutrition surface than the Dashboard's Fuel Gauge widget. */

function LegacyNutritionModule({ calorieLog, setCalorieLog, waterLog, setWaterLog, vitals }) {
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [showAdd, setShowAdd] = useState(false);

  const dayEntries = useMemo(() => calorieLog.filter(c => c.date === selectedDate), [calorieLog, selectedDate]);
  const consumed = dayEntries.reduce((s, c) => s + c.calories, 0);
  const protein = Math.round(dayEntries.reduce((s, c) => s + (c.protein || 0), 0));
  const carbs = Math.round(dayEntries.reduce((s, c) => s + (c.carbs || 0), 0));
  const fats = Math.round(dayEntries.reduce((s, c) => s + (c.fats || 0), 0));

  const caloriesGoal = vitals.caloriesGoal || 2000;
  const proteinGoal = vitals.proteinGoal || 150;
  const carbsGoal = vitals.carbsGoal || 250;
  const fatsGoal = vitals.fatsGoal || 70;
  const waterGoal = vitals.waterGoal || 2500;
  const waterMl = waterLog[selectedDate] || 0;

  const recentNames = useMemo(() => {
    const counts = {};
    calorieLog.forEach(c => { counts[c.name] = (counts[c.name] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n]) => n);
  }, [calorieLog]);

  const addMeal = (entry) => setCalorieLog([{ ...entry, date: selectedDate }, ...calorieLog]);
  const updateMeal = (id, updates) => setCalorieLog(calorieLog.map(c => c.id === id ? { ...c, ...updates } : c));
  const removeMeal = (id) => setCalorieLog(calorieLog.filter(c => c.id !== id));
  const setWater = (ml) => setWaterLog({ ...waterLog, [selectedDate]: Math.max(0, ml) });

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const calScore = clamp01(1 - Math.abs(consumed - caloriesGoal) / caloriesGoal);
  const proteinScore = clamp01(protein / proteinGoal);
  const carbsScore = clamp01(1 - Math.abs(carbs - carbsGoal) / carbsGoal);
  const fatsScore = clamp01(1 - Math.abs(fats - fatsGoal) / fatsGoal);
  const waterScore = clamp01(waterMl / waterGoal);
  const nutritionScore = Math.round(calScore * 30 + proteinScore * 25 + carbsScore * 15 + fatsScore * 10 + waterScore * 20);

  const breakdown = [
    { label: "Calories", color: T.gold },
    { label: "Protein", color: T.coral },
    { label: "Carbs", color: T.brass },
    { label: "Fats", color: T.sky },
    { label: "Water", color: T.sky },
  ];

  return (
    <div className="space-y-4 relative">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Eyebrow color={T.gold}>Fuel & Hydration</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Nutrition</h2>
        </div>
        <div className="flex items-center gap-3">
          <NutritionDateNav date={selectedDate} setDate={setSelectedDate} />
          <PrimaryBtn color={T.gold} onClick={() => setShowAdd(true)}><Plus size={16} /> Log meal</PrimaryBtn>
        </div>
      </div>

      <NutritionScoreCard score={nutritionScore} breakdown={breakdown} />

      <Panel style={{ padding: 18 }}>
        <Eyebrow color={T.gold}>Today's Rings</Eyebrow>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-1">
          <Ring pct={caloriesGoal ? consumed / caloriesGoal : 0} color={T.gold} size={84} stroke={8} label="kcal" value={consumed} />
          <Ring pct={proteinGoal ? protein / proteinGoal : 0} color={T.coral} size={84} stroke={8} label="protein g" value={protein} />
          <Ring pct={carbsGoal ? carbs / carbsGoal : 0} color={T.brass} size={84} stroke={8} label="carbs g" value={carbs} />
          <Ring pct={fatsGoal ? fats / fatsGoal : 0} color={T.sky} size={84} stroke={8} label="fats g" value={fats} />
        </div>
      </Panel>

      <div className="grid md:grid-cols-2 gap-4">
        <WeeklyProgress calorieLog={calorieLog} caloriesGoal={caloriesGoal} />
        <WaterTracker ml={waterMl} goal={waterGoal} onSet={setWater} />
      </div>

      <MealTimeline entries={dayEntries} onUpdate={updateMeal} onRemove={removeMeal} />

      <NutritionFAB onClick={() => setShowAdd(true)} />

      {showAdd && <AddMealModal recentNames={recentNames} onClose={() => setShowAdd(false)} onAdd={addMeal} />}
    </div>
  );
}

//* ================= NUTRITION module ================= */
/* Apple Health rings + MacroFactor-style daily macro tracking, layered on
   top of the same instrument-panel primitives used everywhere else:
   Panel / Ring / Eyebrow / PrimaryBtn / Modal. Nothing here introduces a
   new visual language — it's the existing tokens applied to a deeper,
   dedicated nutrition surface than the Dashboard's Fuel Gauge widget. */

function shiftDate(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function NutritionDateNav({ date, setDate }) {
  const isToday = date === todayStr();
  const label = isToday
    ? "Today"
    : new Date(date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  return (
    <div className="flex items-center gap-1">
      <IconBtn title="Previous day" onClick={() => setDate(shiftDate(date, -1))}><ChevronLeft size={18} /></IconBtn>
      <div className="px-2 text-sm font-semibold min-w-[92px] text-center" style={{ color: T.text, fontFamily: "Inter, sans-serif" }}>
        {label}
      </div>
      <IconBtn title="Next day" onClick={() => setDate(shiftDate(date, 1))}><ChevronRight size={18} /></IconBtn>
      {!isToday && (
        <button onClick={() => setDate(todayStr())} className="ml-1 text-xs font-semibold px-2 py-1 rounded-full" style={{ color: T.sky, background: T.sky + "1a" }}>
          Jump to today
        </button>
      )}
    </div>
  );
}

function NutritionScoreCard({ score, breakdown }) {
  const color = score >= 80 ? T.teal : score >= 55 ? T.gold : T.coral;
  const verdict = score >= 80 ? "Excellent" : score >= 55 ? "On track" : "Needs attention";
  return (
    <Panel style={{ padding: 20 }}>
      <div className="flex items-center gap-5">
        <Ring pct={score / 100} color={color} size={92} stroke={9} label="score" value={score} />
        <div className="flex-1">
          <Eyebrow color={color}>Nutrition Score — {verdict}</Eyebrow>
          <div style={{ color: T.muted, fontSize: 12.5, lineHeight: 1.6 }}>
            Blends how close you landed to your calorie target, protein and carb/fat balance, and hydration into one number.
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2.5">
            {breakdown.map(b => (
              <div key={b.label} className="flex items-center gap-1.5 text-xs" style={{ color: T.muted }}>
                <span style={{ width: 6, height: 6, borderRadius: 999, background: b.color }} />
                {b.label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}

// ---- Feature: Saved/Favorite Meals (one-tap logging) ----
function FavoriteMealsPanel({ favoriteMeals, onLog, onRemove }) {
  return (
    <Panel style={{ padding: 16 }}>
      <div className="flex items-center justify-between mb-3">
        <Eyebrow icon={Heart} color={T.coral}>Favorite Meals</Eyebrow>
        <span style={{ color: T.muted, fontSize: 11 }}>{favoriteMeals.length}</span>
      </div>
      {favoriteMeals.length === 0 ? (
        <div style={{ color: T.muted, fontSize: 12.5 }}>
          Save a meal as a favorite next time you log it — then one tap re-logs it here.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {favoriteMeals.map(f => (
            <div key={f.id} className="relative group">
              <button
                onClick={() => onLog(f)}
                className="w-full flex flex-col items-start gap-1 p-3 rounded-xl text-left transition-colors"
                style={{ background: T.surface2, border: `1px solid ${T.line}` }}
                onMouseEnter={(e) => (e.currentTarget.style.borderColor = T.coral)}
                onMouseLeave={(e) => (e.currentTarget.style.borderColor = T.line)}
              >
                <span style={{ color: T.text, fontSize: 13, fontWeight: 600 }}>{f.name}</span>
                <span style={{ color: T.muted, fontSize: 11, fontFamily: "JetBrains Mono, monospace" }}>
                  {f.calories} kcal · {f.protein || 0}P
                </span>
              </button>
              <button
                onClick={() => onRemove(f.id)}
                title="Remove favorite"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ background: T.surface, border: `1px solid ${T.line}`, color: T.coral }}
              >
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// ---- Feature: Meal Suggestions ("Need 60g protein, 400 kcal left") ----
function MealSuggestionsPanel({ remainingCalories, remainingProtein, favoriteMeals, onLog }) {
  const fits = favoriteMeals
    .filter(f => f.calories <= Math.max(remainingCalories, 0) + 50) // small grace margin
    .sort((a, b) => (b.protein || 0) - (a.protein || 0))
    .slice(0, 3);

  const calText = remainingCalories > 0 ? `${remainingCalories} kcal left` : `${Math.abs(remainingCalories)} kcal over`;
  const proteinText = remainingProtein > 0 ? `Need ${remainingProtein}g protein` : `Protein goal hit`;

  return (
    <Panel style={{ padding: 16 }}>
      <Eyebrow icon={Target} color={T.gold}>Meal Suggestions</Eyebrow>
      <div style={{ color: T.text, fontSize: 14, marginTop: 2 }}>{proteinText}, {calText}.</div>
      {fits.length > 0 ? (
        <div className="mt-3 space-y-1.5">
          {fits.map(f => (
            <button key={f.id} onClick={() => onLog(f)} className="flex items-center justify-between w-full text-sm text-left px-2.5 py-1.5 rounded-lg"
              style={{ background: T.surface2 }}>
              <span style={{ color: T.text }}>{f.name}</span>
              <span style={{ color: T.muted, fontSize: 11.5, fontFamily: "JetBrains Mono, monospace" }}>{f.calories} kcal · {f.protein || 0}g P</span>
            </button>
          ))}
        </div>
      ) : (
        <div style={{ color: T.muted, fontSize: 12, marginTop: 8 }}>
          {favoriteMeals.length === 0 ? "Save some favorite meals to get suggestions that fit your remaining budget." : "None of your favorites fit what's left today."}
        </div>
      )}
    </Panel>
  );
}

// ---- Feature: Macro Breakdown (pie chart + percentages) ----
function MacroBreakdownChart({ protein, carbs, fats }) {
  const pCal = protein * 4, cCal = carbs * 4, fCal = fats * 9;
  const total = pCal + cCal + fCal;
  const data = [
    { name: "Protein", value: pCal, grams: protein, color: T.coral },
    { name: "Carbs", value: cCal, grams: carbs, color: T.brass },
    { name: "Fats", value: fCal, grams: fats, color: T.sky },
  ];

  return (
    <Panel style={{ padding: 16 }}>
      <Eyebrow icon={Percent} color={T.gold}>Macro Breakdown</Eyebrow>
      {total === 0 ? (
        <div style={{ color: T.muted, fontSize: 12.5, marginTop: 8 }}>Log a meal to see your macro split.</div>
      ) : (
        <div className="flex items-center gap-4 mt-1">
          <div style={{ width: 100, height: 100, flexShrink: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={30} outerRadius={48} paddingAngle={3}>
                  {data.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex-1 space-y-1.5">
            {data.map(d => (
              <div key={d.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5" style={{ color: T.text }}>
                  <span style={{ width: 7, height: 7, borderRadius: 999, background: d.color }} /> {d.name}
                </span>
                <span style={{ color: T.muted, fontSize: 12, fontFamily: "JetBrains Mono, monospace" }}>
                  {d.grams}g · {total ? Math.round((d.value / total) * 100) : 0}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

// ---- Feature: Nutrition Insights ----
// Simple, honestly-labeled pattern detection: compares average protein on
// days that had a logged workout vs. days that didn't, and weekday vs.
// weekend calorie averages. Needs at least 2 days in each bucket before it
// says anything, so it doesn't draw conclusions from noise.
function computeWellnessScore(habits, journal, vitals, calorieLog, today) {
  let score = 0, maxScore = 0;
  
  // Habit completion (max 30 points)
  const activeHabits = habits.filter(h => !h.archived);
  if (activeHabits.length > 0) {
    const todayDone = activeHabits.filter(h => h.completions[today]).length;
    score += (todayDone / activeHabits.length) * 30;
    maxScore += 30;
  }
  
  // Mood tracking (max 25 points)
  const todayJournal = journal.find(j => j.date === today);
  if (todayJournal && todayJournal.mood !== undefined) {
    score += (todayJournal.mood / 4) * 25;  // mood is 0-4
    maxScore += 25;
  }
  
  // Sleep (max 20 points)
  const sleepGoal = vitals.sleepGoal || 8;
  const sleepHours = vitals.sleepHours || 0;
  const sleepPct = Math.min(sleepHours / sleepGoal, 1);
  score += sleepPct * 20;
  maxScore += 20;
  
  // Nutrition (max 25 points)
  const consumedToday = (calorieLog || []).filter(c => c.date === today).reduce((s, c) => s + c.calories, 0);
  const calorieGoal = vitals.caloriesGoal || 2500;
  const calorieVariance = Math.abs(consumedToday - calorieGoal) / calorieGoal;
  const nutritionScore = Math.max(0, (1 - calorieVariance) * 25);
  score += nutritionScore;
  maxScore += 25;
  
  return maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
}

function WellnessCard({ habits, journal, vitals, calorieLog, today }) {
  const wellness = useMemo(() => computeWellnessScore(habits, journal, vitals, calorieLog, today), [habits, journal, vitals, calorieLog, today]);
  
  let wellnessColor = T.coral;
  if (wellness >= 75) wellnessColor = T.teal;
  else if (wellness >= 50) wellnessColor = T.brass;
  
  return (
    <Panel style={{ padding: 16 }}>
      <div className="flex items-center justify-between">
        <Eyebrow icon={Heart} color={wellnessColor}>Wellness Score</Eyebrow>
        <div style={{ fontSize: 28, fontWeight: 700, color: wellnessColor, fontFamily: "JetBrains Mono, monospace" }}>{wellness}%</div>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>
        {wellness >= 75 ? "Great day! You're on track across all areas." : wellness >= 50 ? "Good progress — focus on the gaps." : "Room to improve — small actions matter."}
      </div>
    </Panel>
  );
}

function computeNutritionInsights(calorieLog, workouts) {
  const dateTotals = {};
  calorieLog.forEach(c => {
    if (!dateTotals[c.date]) dateTotals[c.date] = { calories: 0, protein: 0 };
    dateTotals[c.date].calories += c.calories;
    dateTotals[c.date].protein += (c.protein || 0);
  });
  const entries = Object.entries(dateTotals);
  const avg = (list, key) => list.length ? Math.round(list.reduce((s, [, v]) => s + v[key], 0) / list.length) : null;

  const insights = [];

  const workoutDates = new Set((workouts || []).map(w => w.date));
  const workoutDays = entries.filter(([d]) => workoutDates.has(d));
  const restDays = entries.filter(([d]) => !workoutDates.has(d));
  if (workoutDays.length >= 2 && restDays.length >= 2) {
    const wp = avg(workoutDays, "protein"), rp = avg(restDays, "protein");
    if (wp > rp) insights.push(`Protein is highest on workout days (${wp}g vs ${rp}g on rest days).`);
    else if (rp > wp) insights.push(`Protein is actually lower on workout days (${wp}g vs ${rp}g on rest days) — worth fueling training harder.`);
  }

  const weekday = entries.filter(([d]) => { const day = new Date(d + "T00:00:00").getDay(); return day >= 1 && day <= 5; });
  const weekend = entries.filter(([d]) => { const day = new Date(d + "T00:00:00").getDay(); return day === 0 || day === 6; });
  if (weekday.length >= 2 && weekend.length >= 2) {
    const wc = avg(weekday, "calories"), we = avg(weekend, "calories");
    if (wc > 0 && we > wc * 1.1) insights.push(`Weekend calories run about ${Math.round((we / wc - 1) * 100)}% higher than weekdays.`);
  }

  if (insights.length === 0) insights.push("Log meals across a few more days — including some workout days — to unlock personalized insights.");
  return insights;
}

function NutritionInsightsPanel({ calorieLog, workouts }) {
  const insights = useMemo(() => computeNutritionInsights(calorieLog, workouts), [calorieLog, workouts]);
  return (
    <Panel style={{ padding: 16 }}>
      <Eyebrow icon={Lightbulb} color={T.violet}>Nutrition Insights</Eyebrow>
      <div className="space-y-2 mt-2">
        {insights.map((text, i) => (
          <div key={i} className="flex items-start gap-2 text-sm">
            <Sparkles size={13} color={T.violet} style={{ marginTop: 2, flexShrink: 0 }} />
            <span style={{ color: T.text }}>{text}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function WeeklyProgress({ calorieLog, caloriesGoal }) {
  const data = useMemo(() => {
    const days = daysAgoArr(7);
    return days.map(d => {
      const dayTotal = calorieLog.filter(c => c.date === d).reduce((s, c) => s + c.calories, 0);
      return { date: fmtDate(d), calories: dayTotal, over: dayTotal > caloriesGoal };
    });
  }, [calorieLog, caloriesGoal]);

  const avg = data.length ? Math.round(data.reduce((s, d) => s + d.calories, 0) / data.length) : 0;
  const onTargetDays = data.filter(d => d.calories > 0 && Math.abs(d.calories - caloriesGoal) <= caloriesGoal * 0.1).length;

  return (
    <Panel style={{ padding: 16 }}>
      <div className="flex items-center justify-between mb-1">
        <Eyebrow color={T.teal}>Weekly Progress</Eyebrow>
        <div className="text-xs" style={{ color: T.muted }}>
          Avg <span style={{ color: T.text, fontFamily: "JetBrains Mono, monospace" }}>{avg}</span> kcal · {onTargetDays}/7 days on target
        </div>
      </div>
      <div style={{ height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke={T.line} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" stroke={T.muted} fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke={T.muted} fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text }} />
            <ReferenceLine y={caloriesGoal} stroke={T.muted} strokeDasharray="4 4" />
            <Bar dataKey="calories" radius={[6, 6, 0, 0]}>
              {data.map((d, i) => <Cell key={i} fill={d.over ? T.coral : T.teal} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

function WaterTracker({ ml, goal, onSet }) {
  const cupsTarget = Math.max(1, Math.round(goal / WATER_UNIT_ML));
  const cupsFilled = Math.min(cupsTarget, Math.floor(ml / WATER_UNIT_ML));
  const pct = goal ? Math.min(1, ml / goal) : 0;

  const clickCup = (i) => {
    onSet(i < cupsFilled ? i * WATER_UNIT_ML : (i + 1) * WATER_UNIT_ML);
  };

  return (
    <Panel style={{ padding: 18 }}>
      <div className="flex items-center justify-between mb-3">
        <Eyebrow color={T.sky}>Water Tracker</Eyebrow>
        <div className="text-xs" style={{ color: T.muted }}>
          <span style={{ color: T.text, fontFamily: "JetBrains Mono, monospace" }}>{ml}</span> / {goal} ml
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mb-3">
        {Array.from({ length: cupsTarget }).map((_, i) => {
          const filled = i < cupsFilled;
          return (
            <button key={i} aria-label={`Glass ${i + 1} of ${cupsTarget}`} onClick={() => clickCup(i)}>
              <Droplet size={26} color={filled ? T.sky : T.line} fill={filled ? T.sky + "55" : "none"} />
            </button>
          );
        })}
      </div>
      <div className="h-1.5 rounded-full overflow-hidden mb-3" style={{ background: T.surface2 }}>
        <div style={{ width: `${pct * 100}%`, height: "100%", background: `linear-gradient(90deg, ${GRAD[T.sky][0]}, ${GRAD[T.sky][1]})`, transition: "width .4s" }} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => onSet(Math.max(0, ml - WATER_UNIT_ML))} className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1" style={{ background: T.surface2, color: T.muted, border: `1px solid ${T.line}` }}>
          <Minus size={12} /> {WATER_UNIT_ML}ml
        </button>
        <button onClick={() => onSet(ml + WATER_UNIT_ML)} className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1" style={{ background: T.sky + "22", color: T.sky, border: `1px solid ${T.line}` }}>
          <Plus size={12} /> {WATER_UNIT_ML}ml
        </button>
        <button onClick={() => onSet(ml + 500)} className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1" style={{ background: T.sky + "22", color: T.sky, border: `1px solid ${T.line}` }}>
          <Plus size={12} /> 500ml
        </button>
      </div>
    </Panel>
  );
}

function MealEditRow({ entry, onSave, onCancel }) {
  const [draft, setDraft] = useState({
    name: entry.name, time: entry.time || "12:00", mealType: entry.mealType || "snack",
    calories: String(entry.calories), protein: String(entry.protein || 0),
    carbs: String(entry.carbs || 0), fats: String(entry.fats || 0),
  });
  const save = () => {
    const n = parseInt(draft.calories, 10);
    if (!n) return;
    onSave({
      name: draft.name.trim() || "Meal", time: draft.time, mealType: draft.mealType,
      calories: n, protein: parseFloat(draft.protein) || 0, carbs: parseFloat(draft.carbs) || 0, fats: parseFloat(draft.fats) || 0,
    });
  };
  return (
    <div className="p-2.5 rounded-lg space-y-2" style={{ background: T.surface2 }}>
      <div className="flex flex-wrap gap-1.5">
        <Input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} style={{ flex: "2 1 120px" }} placeholder="Name" />
        <Input type="time" value={draft.time} onChange={e => setDraft({ ...draft, time: e.target.value })} style={{ flex: "1 1 90px" }} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Input type="number" value={draft.calories} onChange={e => setDraft({ ...draft, calories: e.target.value })} style={{ flex: "1 1 60px" }} placeholder="kcal" />
        <Input type="number" value={draft.protein} onChange={e => setDraft({ ...draft, protein: e.target.value })} style={{ flex: "1 1 60px" }} placeholder="P g" />
        <Input type="number" value={draft.carbs} onChange={e => setDraft({ ...draft, carbs: e.target.value })} style={{ flex: "1 1 60px" }} placeholder="C g" />
        <Input type="number" value={draft.fats} onChange={e => setDraft({ ...draft, fats: e.target.value })} style={{ flex: "1 1 60px" }} placeholder="F g" />
        <IconBtn title="Save changes" onClick={save}><Check size={16} color={T.teal} /></IconBtn>
        <IconBtn title="Cancel edit" danger onClick={onCancel}><X size={16} /></IconBtn>
      </div>
    </div>
  );
}

function MealTimeline({ entries, onUpdate, onRemove, onSaveFavorite, favoriteMeals }) {
  const [editingId, setEditingId] = useState(null);
  const isFavorited = (name) => favoriteMeals.some(f => f.name.toLowerCase() === name.toLowerCase());

  return (
    <Panel style={{ padding: 0 }}>
      <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: `1px solid ${T.line}` }}>
        <Eyebrow color={T.gold}>Meal Timeline</Eyebrow>
        <div className="text-xs" style={{ color: T.muted }}>{entries.length} logged</div>
      </div>
      {MEAL_TYPES.map(mt => {
        const items = entries.filter(e => (e.mealType || "snack") === mt.id).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
        if (items.length === 0) return null;
        const subtotal = items.reduce((s, e) => s + e.calories, 0);
        const Icon = mt.icon;
        return (
          <div key={mt.id} className="px-4 py-3" style={{ borderBottom: `1px solid ${T.line}` }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Icon size={15} color={mt.color} />
                <span className="text-sm font-semibold" style={{ color: mt.color }}>{mt.label}</span>
              </div>
              <span className="text-xs font-mono" style={{ color: T.muted, fontFamily: "JetBrains Mono, monospace" }}>{subtotal} kcal</span>
            </div>
            <div className="space-y-2">
              {items.map(e => editingId === e.id ? (
                <MealEditRow key={e.id} entry={e} onCancel={() => setEditingId(null)} onSave={(updates) => { onUpdate(e.id, updates); setEditingId(null); }} />
              ) : (
                <div key={e.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    {e.time && <span style={{ color: T.muted, fontSize: 11.5, fontFamily: "JetBrains Mono, monospace", width: 44 }}>{fmtTime12(e.time)}</span>}
                    <span style={{ color: T.text }}>{e.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span style={{ fontFamily: "JetBrains Mono, monospace", color: T.muted, fontSize: 11.5 }}>
                      {e.calories} kcal · {e.protein || 0}P · {e.carbs || 0}C · {e.fats || 0}F
                    </span>
                    <IconBtn title={isFavorited(e.name) ? "Already a favorite" : "Save as favorite"} onClick={() => onSaveFavorite(e)}>
                      <Heart size={13} color={isFavorited(e.name) ? T.coral : T.muted} fill={isFavorited(e.name) ? T.coral : "none"} />
                    </IconBtn>
                    <IconBtn title="Edit meal" onClick={() => setEditingId(e.id)}><Edit3 size={13} /></IconBtn>
                    <IconBtn title="Remove meal" danger onClick={() => onRemove(e.id)}><Trash2 size={13} /></IconBtn>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {entries.length === 0 && <div className="text-center py-10" style={{ color: T.muted }}>Nothing logged for this day yet.</div>}
    </Panel>
  );
}

function AddMealModal({ recentNames, onClose, onAdd, onAddFavorite }) {
  const [mealType, setMealType] = useState(mealTypeFor(new Date().getHours()));
  const [time, setTime] = useState(nowTimeStr());
  const [name, setName] = useState("");
  const [cals, setCals] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fats, setFats] = useState("");
  const [saveFav, setSaveFav] = useState(false);

  const submit = () => {
    const n = parseInt(cals, 10);
    if (!n) return;
    const entry = {
      id: uid(), name: name.trim() || "Meal", mealType, time,
      calories: n, protein: parseFloat(protein) || 0, carbs: parseFloat(carbs) || 0, fats: parseFloat(fats) || 0,
    };
    onAdd(entry);
    if (saveFav) onAddFavorite(entry);
    onClose();
  };

  return (
    <Modal title="Log a meal" onClose={onClose}>
      <div className="space-y-3">
        {recentNames.length > 0 && (
          <div>
            <Eyebrow>Recent</Eyebrow>
            <div className="flex flex-wrap gap-1.5">
              {recentNames.map(n => (
                <button key={n} onClick={() => setName(n)} className="px-2.5 py-1 rounded-full text-xs" style={{ background: T.surface2, color: T.text, border: `1px solid ${T.line}` }}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <Eyebrow>Meal</Eyebrow>
          <div className="grid grid-cols-4 gap-1.5">
            {MEAL_TYPES.map(mt => {
              const Icon = mt.icon;
              const active = mealType === mt.id;
              return (
                <button key={mt.id} onClick={() => setMealType(mt.id)}
                  className="flex flex-col items-center gap-1 py-2 rounded-lg text-xs font-medium"
                  style={{ background: active ? mt.color + "22" : T.surface2, border: active ? `1px solid ${mt.color}` : `1px solid ${T.line}`, color: active ? mt.color : T.muted }}>
                  <Icon size={15} />
                  {mt.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Eyebrow>Name</Eyebrow>
            <Input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Grilled chicken bowl" onKeyDown={e => e.key === "Enter" && submit()} />
          </div>
          <div>
            <Eyebrow>Time</Eyebrow>
            <Input type="time" value={time} onChange={e => setTime(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <div><div className="text-xs mb-1" style={{ color: T.muted }}>kcal</div><Input type="number" value={cals} onChange={e => setCals(e.target.value)} /></div>
          <div><div className="text-xs mb-1" style={{ color: T.muted }}>Protein g</div><Input type="number" value={protein} onChange={e => setProtein(e.target.value)} /></div>
          <div><div className="text-xs mb-1" style={{ color: T.muted }}>Carbs g</div><Input type="number" value={carbs} onChange={e => setCarbs(e.target.value)} /></div>
          <div><div className="text-xs mb-1" style={{ color: T.muted }}>Fat g</div><Input type="number" value={fats} onChange={e => setFats(e.target.value)} /></div>
        </div>
        <button onClick={() => setSaveFav(f => !f)} className="flex items-center gap-2 text-sm">
          <Heart size={16} color={saveFav ? T.coral : T.muted} fill={saveFav ? T.coral : "none"} />
          <span style={{ color: saveFav ? T.text : T.muted }}>Save as favorite meal</span>
        </button>
        <PrimaryBtn color={T.gold} onClick={submit} style={{ width: "100%", justifyContent: "center" }}>Log meal</PrimaryBtn>
      </div>
    </Modal>
  );
}

function NutritionFAB({ onClick }) {
  const [g1, g2] = GRAD[T.gold];
  return (
    <button
      onClick={onClick}
      aria-label="Log a meal"
      className="fixed z-30 flex items-center justify-center rounded-full transition-transform active:scale-90 bottom-24 md:bottom-8 right-5 md:right-8"
      style={{
        width: 56, height: 56,
        background: `linear-gradient(135deg, ${g1}, ${g2})`,
        boxShadow: `${glow(T.gold, 0.55)}, 0 8px 20px -6px rgba(0,0,0,0.6)`,
        border: "none",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.06)")}
      onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
    >
      <Plus size={26} color="#14161C" />
    </button>
  );
}

function NutritionModule({ calorieLog, setCalorieLog, waterLog, setWaterLog, vitals, workouts, favoriteMeals, setFavoriteMeals }) {
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [showAdd, setShowAdd] = useState(false);

  const dayEntries = useMemo(() => calorieLog.filter(c => c.date === selectedDate), [calorieLog, selectedDate]);
  const consumed = dayEntries.reduce((s, c) => s + c.calories, 0);
  const protein = Math.round(dayEntries.reduce((s, c) => s + (c.protein || 0), 0));
  const carbs = Math.round(dayEntries.reduce((s, c) => s + (c.carbs || 0), 0));
  const fats = Math.round(dayEntries.reduce((s, c) => s + (c.fats || 0), 0));

  const caloriesGoal = vitals.caloriesGoal || 2000;
  const proteinGoal = vitals.proteinGoal || 150;
  const carbsGoal = vitals.carbsGoal || 250;
  const fatsGoal = vitals.fatsGoal || 70;
  const waterGoal = vitals.waterGoal || 2500;
  const waterMl = waterLog[selectedDate] || 0;

  const recentNames = useMemo(() => {
    const counts = {};
    calorieLog.forEach(c => { counts[c.name] = (counts[c.name] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n]) => n);
  }, [calorieLog]);

  const addMeal = (entry) => setCalorieLog([{ ...entry, date: selectedDate }, ...calorieLog]);
  const updateMeal = (id, updates) => setCalorieLog(calorieLog.map(c => c.id === id ? { ...c, ...updates } : c));
  const removeMeal = (id) => setCalorieLog(calorieLog.filter(c => c.id !== id));
  const setWater = (ml) => setWaterLog({ ...waterLog, [selectedDate]: Math.max(0, ml) });

  // ---- Feature: favorite meals — save + one-tap log ----
  const addFavorite = (entry) => {
    if (favoriteMeals.some(f => f.name.toLowerCase() === entry.name.toLowerCase())) return;
    setFavoriteMeals([...favoriteMeals, {
      id: uid(), name: entry.name, calories: entry.calories,
      protein: entry.protein || 0, carbs: entry.carbs || 0, fats: entry.fats || 0,
    }]);
  };
  const removeFavorite = (id) => setFavoriteMeals(favoriteMeals.filter(f => f.id !== id));
  const logFavorite = (fav) => {
    const hour = new Date().getHours();
    addMeal({
      id: uid(), name: fav.name, mealType: mealTypeFor(hour), time: nowTimeStr(),
      calories: fav.calories, protein: fav.protein || 0, carbs: fav.carbs || 0, fats: fav.fats || 0,
    });
  };

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const calScore = clamp01(1 - Math.abs(consumed - caloriesGoal) / caloriesGoal);
  const proteinScore = clamp01(protein / proteinGoal);
  const carbsScore = clamp01(1 - Math.abs(carbs - carbsGoal) / carbsGoal);
  const fatsScore = clamp01(1 - Math.abs(fats - fatsGoal) / fatsGoal);
  const waterScore = clamp01(waterMl / waterGoal);
  const nutritionScore = Math.round(calScore * 30 + proteinScore * 25 + carbsScore * 15 + fatsScore * 10 + waterScore * 20);

  const breakdown = [
    { label: "Calories", color: T.gold },
    { label: "Protein", color: T.coral },
    { label: "Carbs", color: T.brass },
    { label: "Fats", color: T.sky },
    { label: "Water", color: T.sky },
  ];

  const isToday = selectedDate === todayStr();

  return (
    <div className="space-y-4 relative">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Eyebrow color={T.gold}>Fuel & Hydration</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Nutrition</h2>
        </div>
        <div className="flex items-center gap-3">
          <NutritionDateNav date={selectedDate} setDate={setSelectedDate} />
          <PrimaryBtn color={T.gold} onClick={() => setShowAdd(true)}><Plus size={16} /> Log meal</PrimaryBtn>
        </div>
      </div>

      <NutritionScoreCard score={nutritionScore} breakdown={breakdown} />

      <FavoriteMealsPanel favoriteMeals={favoriteMeals} onLog={logFavorite} onRemove={removeFavorite} />

      {isToday ? (
        <MealSuggestionsPanel
          remainingCalories={caloriesGoal - consumed}
          remainingProtein={Math.max(0, proteinGoal - protein)}
          favoriteMeals={favoriteMeals}
          onLog={logFavorite}
        />
      ) : (
        <Panel style={{ padding: 16 }}>
          <Eyebrow icon={Target} color={T.gold}>Meal Suggestions</Eyebrow>
          <div style={{ color: T.muted, fontSize: 12.5, marginTop: 4 }}>Suggestions are based on today's remaining budget — jump to today to see them.</div>
        </Panel>
      )}

      <Panel style={{ padding: 18 }}>
        <Eyebrow color={T.gold}>Today's Rings</Eyebrow>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-1">
          <Ring pct={caloriesGoal ? consumed / caloriesGoal : 0} color={T.gold} size={84} stroke={8} label="kcal" value={consumed} />
          <Ring pct={proteinGoal ? protein / proteinGoal : 0} color={T.coral} size={84} stroke={8} label="protein g" value={protein} />
          <Ring pct={carbsGoal ? carbs / carbsGoal : 0} color={T.brass} size={84} stroke={8} label="carbs g" value={carbs} />
          <Ring pct={fatsGoal ? fats / fatsGoal : 0} color={T.sky} size={84} stroke={8} label="fats g" value={fats} />
        </div>
      </Panel>

      <div className="grid md:grid-cols-2 gap-4">
        <MacroBreakdownChart protein={protein} carbs={carbs} fats={fats} />
        <WaterTracker ml={waterMl} goal={waterGoal} onSet={setWater} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <WeeklyProgress calorieLog={calorieLog} caloriesGoal={caloriesGoal} />
        <NutritionInsightsPanel calorieLog={calorieLog} workouts={workouts} />
      </div>

      <MealTimeline entries={dayEntries} onUpdate={updateMeal} onRemove={removeMeal} onSaveFavorite={addFavorite} favoriteMeals={favoriteMeals} />

      <NutritionFAB onClick={() => setShowAdd(true)} />

      {showAdd && <AddMealModal recentNames={recentNames} onClose={() => setShowAdd(false)} onAdd={addMeal} onAddFavorite={addFavorite} />}
    </div>
  );
}
/* ================= App Error Boundary ================= */

// FIX: a basic error boundary so a malformed import or a bug in one module
// doesn't take down the entire app with a blank white screen.
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ background: T.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ maxWidth: 420, textAlign: "center", color: T.text, fontFamily: "Inter, sans-serif" }}>
            <AlertTriangle size={28} color={T.coral} style={{ margin: "0 auto 12px" }} />
            <div style={{ fontFamily: "Fraunces, serif", fontSize: 20, marginBottom: 8 }}>Something went wrong</div>
            <div style={{ color: T.muted, fontSize: 13, marginBottom: 16 }}>
              {this.state.error?.message || "An unexpected error occurred while rendering LifeOS."}
            </div>
            <PrimaryBtn onClick={() => window.location.reload()}>Reload</PrimaryBtn>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ================= APP SHELL ================= */

function CommandPalette({ open, onClose, actions }) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  useEffect(() => { if (open) { setQ(""); setIdx(0); } }, [open]);

  const filtered = useMemo(() => {
    if (!q.trim()) return actions;
    const s = q.toLowerCase();
    return actions.filter(a => a.label.toLowerCase().includes(s) || a.group.toLowerCase().includes(s));
  }, [q, actions]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") { e.preventDefault(); setIdx(i => Math.min(i + 1, filtered.length - 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)); }
      if (e.key === "Enter") { e.preventDefault(); const a = filtered[idx]; if (a) { a.run(); onClose(); } }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, idx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center pt-24 p-4"
      style={{ background: "rgba(6,8,11,0.72)", backdropFilter: "blur(6px)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg">
        <Panel style={{ background: T.surface2, boxShadow: "0 24px 64px -12px rgba(0,0,0,0.6)" }}>
          <div className="flex items-center gap-3 px-4 py-3.5" style={{ borderBottom: `1px solid ${T.line}` }}>
            <Search size={17} color={T.muted} />
            <input
              autoFocus
              value={q}
              onChange={(e) => { setQ(e.target.value); setIdx(0); }}
              placeholder="Jump to a module or run a quick action…"
              aria-label="Search commands"
              className="flex-1 bg-transparent outline-none text-sm"
              style={{ color: T.text, fontFamily: "Inter, sans-serif" }}
            />
            <span className="text-xs px-1.5 py-0.5 rounded" style={{ color: T.muted, border: `1px solid ${T.line}` }}>esc</span>
          </div>
          <div style={{ maxHeight: 360, overflowY: "auto" }} className="py-1.5">
            {filtered.length === 0 && (
              <div className="px-4 py-6 text-sm text-center" style={{ color: T.muted }}>No matches.</div>
            )}
            {filtered.map((a, i) => {
              const Icon = a.icon;
              const active = i === idx;
              return (
                <button
                  key={a.label}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => { a.run(); onClose(); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm"
                  style={{ background: active ? T.surface : "transparent", color: active ? T.text : T.muted }}
                >
                  <Icon size={16} color={active ? a.color : T.muted} />
                  <span className="flex-1">{a.label}</span>
                  <span className="text-xs" style={{ color: T.muted }}>{a.group}</span>
                  {active && <CornerDownLeft size={13} color={T.muted} />}
                </button>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ================= RELATIONSHIPS module ================= */

function TravelModule({ trips, setTrips, journeyData, setJourneyData }) {
  const [view, setView] = useState("rides");
  const [showAdd, setShowAdd] = useState(false);
  const [editingRideId, setEditingRideId] = useState(null);
  const [showVehicle, setShowVehicle] = useState(false);
  const [showClub, setShowClub] = useState(false);
  const [liveLocation, setLiveLocation] = useState(null);
  const locationWatchRef = useRef(null);
  const [form, setForm] = useState({ title: "", startLocation: "", destination: "", route: "", destinations: [], startDate: todayStr(), endDate: "", notes: "", youtubeUrl: "", photoUrl: "", rideType: "bike", tripType: "solo", vehicleId: "", distance: "", participants: "", visibility: "private" });
  const [vehicleForm, setVehicleForm] = useState({ name: "", type: "bike", details: "" });
  const [clubForm, setClubForm] = useState({ name: "", description: "", photo: "", visibility: "private" });
  const [memoryForm, setMemoryForm] = useState({ title: "", story: "", photoUrl: "", visibility: "private", tripId: "" });
  const vehicles = Array.isArray(journeyData?.vehicles) ? journeyData.vehicles : [];
  const clubs = Array.isArray(journeyData?.clubs) ? journeyData.clubs : [];
  const updateJourneyData = (updates) => setJourneyData(prev => ({ ...(prev || {}), ...updates }));

  useEffect(() => () => { if (locationWatchRef.current != null) navigator.geolocation?.clearWatch(locationWatchRef.current); }, []);

  const saveTrip = () => {
    if (!form.title.trim() || !form.destination.trim()) return;
    const updates = { title: form.title.trim(), startLocation: form.startLocation.trim(), destination: form.destination.trim(), route: form.route.trim(), destinations: form.destinations, startDate: form.startDate, endDate: form.endDate, notes: form.notes.trim(), youtubeUrl: form.youtubeUrl.trim(), photoUrl: form.photoUrl, rideType: form.rideType, tripType: form.tripType, vehicleId: form.vehicleId, distance: Number(form.distance) || 0, participants: form.participants.split(",").map(p => p.trim()).filter(Boolean), visibility: form.visibility };
    if (editingRideId) setTrips(prev => prev.map(trip => trip.id === editingRideId ? { ...trip, ...updates } : trip));
    else setTrips(prev => [{ id: uid(), ...updates, snapshots: [], createdAt: todayStr() }, ...(Array.isArray(prev) ? prev : [])]);
    setForm({ title: "", startLocation: "", destination: "", route: "", destinations: [], startDate: todayStr(), endDate: "", notes: "", youtubeUrl: "", photoUrl: "", rideType: "bike", tripType: "solo", vehicleId: "", distance: "", participants: "", visibility: "private" });
    setEditingRideId(null);
    setShowAdd(false);
  };
  const editRide = (trip) => { setEditingRideId(trip.id); setForm({ title: trip.title || "", startLocation: trip.startLocation || "", destination: trip.destination || "", route: trip.route || "", destinations: trip.destinations || [], startDate: trip.startDate || todayStr(), endDate: trip.endDate || "", notes: trip.notes || "", youtubeUrl: trip.youtubeUrl || "", photoUrl: trip.photoUrl || "", rideType: trip.rideType || "bike", tripType: trip.tripType || "solo", vehicleId: trip.vehicleId || "", distance: trip.distance || "", participants: (trip.participants || []).join(", "), visibility: trip.visibility || "private" }); setShowAdd(true); };
  const addDestination = () => setForm(previous => ({ ...previous, destinations: [...previous.destinations, { id: uid(), label: "", date: previous.startDate || todayStr(), caption: "" }] }));
  const updateDestination = (id, updates) => setForm(previous => ({ ...previous, destinations: previous.destinations.map(destination => destination.id === id ? { ...destination, ...updates } : destination) }));
  const removeDestination = (id) => { const related = rideTrips.find(ride => ride.id === editingRideId)?.snapshots?.filter(snapshot => snapshot.destinationId === id) || []; if (related.length && !window.confirm("Remove this destination and its related snapshots?")) return; if (related.length && editingRideId) setTrips(previous => previous.map(ride => ride.id === editingRideId ? { ...ride, snapshots: (ride.snapshots || []).filter(snapshot => snapshot.destinationId !== id) } : ride)); setForm(previous => ({ ...previous, destinations: previous.destinations.filter(item => item.id !== id) })); };
  const moveDestination = (index, direction) => setForm(previous => { const next = [...previous.destinations]; const target = index + direction; if (target < 0 || target >= next.length) return previous; [next[index], next[target]] = [next[target], next[index]]; return { ...previous, destinations: next }; });
  const readPhotoFile = (event, key, setter) => {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => setter(previous => ({ ...previous, [key]: reader.result }));
    reader.readAsDataURL(file);
  };

  const addVehicle = () => {
    if (!vehicleForm.name.trim()) return;
    updateJourneyData({ vehicles: [{ id: uid(), name: vehicleForm.name.trim(), type: vehicleForm.type, details: vehicleForm.details.trim() }, ...vehicles] });
    setVehicleForm({ name: "", type: "bike", details: "" }); setShowVehicle(false);
  };
  const addClub = () => {
    if (!clubForm.name.trim()) return;
    updateJourneyData({ clubs: [{ id: uid(), name: clubForm.name.trim(), description: clubForm.description.trim(), photo: clubForm.photo, visibility: clubForm.visibility, members: [], links: [], posts: [] }, ...clubs] });
    setClubForm({ name: "", description: "", photo: "", visibility: "private" }); setShowClub(false);
  };
  const addMemory = () => {
    if (!memoryForm.title.trim() || !memoryForm.story.trim()) return;
    setTrips(prev => [{ id: uid(), memory: true, title: memoryForm.title.trim(), notes: memoryForm.story.trim(), photoUrl: memoryForm.photoUrl.trim(), visibility: memoryForm.visibility, tripId: memoryForm.tripId, createdAt: todayStr() }, ...(Array.isArray(prev) ? prev : [])]);
    setMemoryForm({ title: "", story: "", photoUrl: "", visibility: "private", tripId: "" });
  };
  const startLocation = () => {
    if (!navigator.geolocation) return;
    if (locationWatchRef.current != null) { navigator.geolocation.clearWatch(locationWatchRef.current); locationWatchRef.current = null; setLiveLocation(null); return; }
    const watchId = navigator.geolocation.watchPosition(position => setLiveLocation({ watchId, latitude: position.coords.latitude, longitude: position.coords.longitude }), () => setLiveLocation({ error: "Location unavailable" }));
    locationWatchRef.current = watchId;
    setLiveLocation({ watchId, loading: true });
  };
  const rideTrips = trips.filter(t => !t.memory);
  const memories = trips.filter(t => t.memory);
  const totalDistance = rideTrips.reduce((sum, ride) => sum + (Number(ride.distance) || 0), 0);
  const vehicleName = (id) => vehicles.find(v => v.id === id)?.name || "No vehicle";
  const RideIcon = (type) => type === "car" ? Car : Bike;
  const tripTypes = ["solo", "family", "couple", "group", "business", "other"];
  const tripTypeLabel = (type) => type ? `${type.charAt(0).toUpperCase()}${type.slice(1)}` : "Solo";
  const tripTypeCount = (type) => rideTrips.filter(ride => (tripTypes.includes(ride.tripType) ? ride.tripType : "other") === type).length;

  const removeTrip = (id) => setTrips(prev => (Array.isArray(prev) ? prev.filter(t => t.id !== id) : []));
  const updateTrip = (id, updates) => setTrips(prev => prev.map(trip => trip.id === id ? { ...trip, ...updates } : trip));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Eyebrow color={T.violet}>Trips & memories</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Journey</h2>
        </div>
        <div className="flex gap-2 flex-wrap">
          <PrimaryBtn color={T.violet} onClick={() => setShowAdd(true)}><Plus size={16} /> Add ride</PrimaryBtn>
          <button onClick={() => setView("garage")} className="px-3 py-2 rounded-lg text-sm" style={{ color: T.violet, border: `1px solid ${T.line}`, background: T.surface2 }}>Garage</button>
        </div>
      </div>

      <JourneyOverview rides={rideTrips} totalDistance={totalDistance} vehicleName={vehicleName} onOpenLogbook={() => setView("rides")} onOpenMemories={() => setView("memories")} />

      <div className="flex flex-wrap gap-2">
        {[{ id: "rides", label: "Ride history" }, { id: "memories", label: "Memories" }, { id: "garage", label: "Garage" }].map(item => (
          <button key={item.id} onClick={() => setView(item.id)} className="px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: view === item.id ? T.violet + "22" : T.surface2, color: view === item.id ? T.violet : T.muted, border: `1px solid ${view === item.id ? T.violet : T.line}` }}>{item.label}</button>
        ))}
      </div>

      {view === "rides" && <>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[{ label: "Rides", value: rideTrips.length }, { label: "Distance", value: `${totalDistance} km` }, { label: "Bike rides", value: rideTrips.filter(r => r.rideType === "bike").length }, { label: "Car rides", value: rideTrips.filter(r => r.rideType === "car").length }].map(stat => <Panel key={stat.label} style={{ padding: 14 }}><Eyebrow>{stat.label}</Eyebrow><div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 20, color: T.text }}>{stat.value}</div></Panel>)}
        </div>
        <Panel style={{ padding: 14 }}><Eyebrow>Trip Types</Eyebrow><div className="flex flex-wrap gap-x-5 gap-y-2 mt-2">{tripTypes.map(type => <div key={type} className="text-xs" style={{ color: T.muted }}>{tripTypeLabel(type)} <span style={{ color: T.text, fontFamily: "JetBrains Mono, monospace" }}>{tripTypeCount(type)}</span></div>)}</div></Panel>
        <Panel style={{ padding: 14 }}>
          <div className="flex items-center justify-between gap-3 flex-wrap"><Eyebrow icon={Navigation}>Live location</Eyebrow><button onClick={startLocation} className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: liveLocation?.watchId != null ? T.coral + "22" : T.teal + "22", color: liveLocation?.watchId != null ? T.coral : T.teal }}>{liveLocation?.watchId != null ? "Stop sharing" : "Start location"}</button></div>
          <div className="text-xs mt-1" style={{ color: T.muted }}>{liveLocation?.latitude ? `${liveLocation.latitude.toFixed(5)}, ${liveLocation.longitude.toFixed(5)}` : liveLocation?.error || "Use this for a basic live position check-in while riding."}</div>
        </Panel>
      </>}

      {view === "rides" && (rideTrips.length === 0 ? (
        <Panel style={{ padding: 18 }}>
          <div style={{ color: T.muted }}>No trips yet. Add your next adventure and keep the memories close.</div>
        </Panel>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {rideTrips.map(trip => {
            const ytId = extractYouTubeId(trip.youtubeUrl);
            const RideMark = RideIcon(trip.rideType);
            return (
              <Panel key={trip.id} style={{ padding: 18 }}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: T.violet + "22", color: T.violet }}>
                        <RideMark size={16} />
                      </div>
                      <div style={{ fontFamily: "Fraunces, serif", fontSize: 18, color: T.text }}>{trip.title}</div>
                    </div>
                    <div className="text-sm" style={{ color: T.muted }}>{trip.destination}</div>
                    <div className="text-xs mt-1" style={{ color: T.violet }}>{trip.rideType === "car" ? "Car" : trip.rideType === "other" ? "Other vehicle" : "Bike"} · {tripTypeLabel(trip.tripType)} · {vehicleName(trip.vehicleId)} · {trip.visibility === "public" ? "Public" : "Private"}</div>
                  </div>
                  <div className="flex gap-1"><IconBtn title="Edit ride" onClick={() => editRide(trip)}><Edit3 size={14} /></IconBtn><IconBtn title="Remove trip" danger onClick={() => removeTrip(trip.id)}><Trash2 size={15} /></IconBtn></div>
                </div>

                <div className="mt-3 space-y-2 text-sm">
                  {(trip.startDate || trip.endDate) && (
                    <div className="flex items-center gap-2" style={{ color: T.text }}>
                      <Calendar size={14} /> {trip.startDate || "—"}{trip.startDate && trip.endDate ? " → " : ""}{trip.endDate || ""}
                    </div>
                  )}
                  {(trip.startLocation || trip.route) && <div className="text-xs" style={{ color: T.muted }}>{trip.startLocation ? `From ${trip.startLocation}` : ""}{trip.startLocation && trip.route ? " · " : ""}{trip.route ? `Route: ${trip.route}` : ""}</div>}
                  <JourneyRouteMap destinations={trip.destinations} />
                  <JourneyDestinationTimeline trip={trip} updateTrip={(updates) => updateTrip(trip.id, updates)} />
                  {trip.notes && <div style={{ color: T.muted }}>{trip.notes}</div>}
                  {trip.distance > 0 && <div style={{ color: T.text }}>{trip.distance} km · {(trip.participants || []).join(", ") || "Solo ride"}</div>}
                  <JourneySnapshots trip={trip} updateTrip={(updates) => updateTrip(trip.id, updates)} />
                  {ytId && (
                    <div className="mt-2 overflow-hidden rounded-xl" style={{ border: `1px solid ${T.line}` }}>
                      <iframe
                        width="100%"
                        height="180"
                        src={`https://www.youtube.com/embed/${ytId}`}
                        title={`${trip.title} video`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
      ))}

      {false && view === "memories" && <Panel style={{ padding: 18 }}><div className="flex items-center justify-between gap-3 mb-3"><Eyebrow icon={Camera}>Public & private memories</Eyebrow><button onClick={() => setMemoryForm(prev => ({ ...prev, open: !prev.open }))} className="text-xs font-semibold" style={{ color: T.violet }}><Plus size={14} /> Add memory</button></div>{memoryForm.open && <div className="space-y-2 mb-4"><Input value={memoryForm.title} onChange={e => setMemoryForm({ ...memoryForm, title: e.target.value })} placeholder="Memory title" /><textarea value={memoryForm.story} onChange={e => setMemoryForm({ ...memoryForm, story: e.target.value })} rows={3} className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none" style={{ background: T.surface, border: `1px solid ${T.line}`, color: T.text }} placeholder="Write the trip story" /><Input value={memoryForm.photoUrl} onChange={e => setMemoryForm({ ...memoryForm, photoUrl: e.target.value })} placeholder="Photo URL (optional)" /><input type="file" accept="image/*" onChange={e => readPhotoFile(e, "photoUrl", setMemoryForm)} className="w-full text-xs" style={{ color: T.muted }} /><Select value={memoryForm.visibility} onChange={e => setMemoryForm({ ...memoryForm, visibility: e.target.value })}><option value="private">Private</option><option value="public">Public</option></Select><button onClick={addMemory} className="text-xs font-semibold" style={{ color: T.violet }}>Save memory</button></div>}{memories.length === 0 ? <div style={{ color: T.muted }}>No memories yet.</div> : <div className="space-y-3">{memories.map(memory => <div key={memory.id} className="flex gap-3"><div className="w-16 h-16 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: T.violet + "18", color: T.violet }}>{memory.photoUrl ? <img src={memory.photoUrl} alt="" className="w-full h-full object-cover rounded-lg" /> : <Camera size={18} />}</div><div><div className="text-sm font-semibold" style={{ color: T.text }}>{memory.title}</div><div className="text-xs" style={{ color: T.muted }}>{memory.notes}</div><div className="text-xs mt-1" style={{ color: T.violet }}>{memory.visibility === "public" ? "Public" : "Private"}</div></div></div>)}</div>}</Panel>}

      {view === "memories" && <><JourneyVisualMemories rides={rideTrips} onEditRide={editRide} /><MemoryFeed trips={trips} setTrips={setTrips} readPhotoFile={readPhotoFile} /></>}

      {false && view === "clubs" && <Panel style={{ padding: 18 }}><div className="flex items-center justify-between mb-3"><Eyebrow icon={Users}>Ride clubs</Eyebrow><button onClick={() => setShowClub(true)} className="text-xs font-semibold" style={{ color: T.violet }}><Plus size={14} /> Add club</button></div>{clubs.length === 0 ? <div style={{ color: T.muted }}>No clubs yet. Add a club for group rides.</div> : <div className="space-y-2">{clubs.map(club => <div key={club.id}><div className="text-sm font-semibold" style={{ color: T.text }}>{club.name}</div><div className="text-xs" style={{ color: T.muted }}>{club.description || "Group ride club"}</div></div>)}</div>}</Panel>}

      {view === "garage" && <VehicleFeed vehicles={vehicles} updateJourneyData={updateJourneyData} readPhotoFile={readPhotoFile} />}

      {showAdd && (
        <Modal title={editingRideId ? "Edit ride" : "Add ride"} onClose={() => { setShowAdd(false); setEditingRideId(null); }}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Ride title</Eyebrow>
              <Input autoFocus value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Sunday coastal ride" onKeyDown={e => e.key === "Enter" && saveTrip()} />
            </div>
            <div>
              <Eyebrow>Route or destination</Eyebrow>
              <Input value={form.destination} onChange={e => setForm({ ...form, destination: e.target.value })} placeholder="e.g. Kyoto, Japan" />
            </div>
            <div className="grid sm:grid-cols-2 gap-3"><Input value={form.startLocation} onChange={e => setForm({ ...form, startLocation: e.target.value })} placeholder="Start location" /><Input value={form.route} onChange={e => setForm({ ...form, route: e.target.value })} placeholder="Route or location details" /></div>
            <div><div className="flex items-center justify-between"><Eyebrow icon={MapPin}>Destinations</Eyebrow><button onClick={addDestination} className="text-xs font-semibold" style={{ color: T.violet }}><Plus size={14} /> Add destination</button></div><div className="space-y-2">{form.destinations.map((destination, index) => <div key={destination.id} className="grid grid-cols-[auto_1fr_1fr_auto_auto_auto] items-center gap-2"><span className="text-xs" style={{ color: T.muted }}>{index + 1}</span><Input value={destination.label} onChange={e => updateDestination(destination.id, { label: e.target.value })} placeholder="e.g. Palakkad, Kerala" /><Input value={destination.stateCountry || ""} onChange={e => updateDestination(destination.id, { stateCountry: e.target.value })} placeholder="State / country" /><Input type="number" min="0" value={destination.distance || ""} onChange={e => updateDestination(destination.id, { distance: e.target.value })} placeholder="km" /><IconBtn title="Move destination up" onClick={() => moveDestination(index, -1)} disabled={index === 0}><ChevronLeft size={14} /></IconBtn><IconBtn title="Move destination down" onClick={() => moveDestination(index, 1)} disabled={index === form.destinations.length - 1}><ChevronRight size={14} /></IconBtn><IconBtn title="Remove destination" danger onClick={() => removeDestination(destination.id)}><Trash2 size={13} /></IconBtn></div>)}</div></div>
            <JourneyRouteMap destinations={form.destinations} />
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Eyebrow>Vehicle type</Eyebrow><Select value={form.rideType} onChange={e => setForm({ ...form, rideType: e.target.value })}><option value="bike">Bike</option><option value="car">Car</option><option value="other">Other</option></Select></div>
              <div><Eyebrow>Vehicle</Eyebrow><Select value={form.vehicleId} onChange={e => setForm({ ...form, vehicleId: e.target.value })}><option value="">No vehicle selected</option>{vehicles.map(vehicle => <option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>)}</Select></div>
            </div>
            <div><Eyebrow>Trip type</Eyebrow><Select value={form.tripType} onChange={e => setForm({ ...form, tripType: e.target.value })}><option value="solo">Solo</option><option value="family">Family</option><option value="couple">Couple</option><option value="group">Group</option><option value="business">Business</option><option value="other">Other</option></Select></div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Eyebrow>Start date</Eyebrow>
                <Input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} />
              </div>
              <div>
                <Eyebrow>End date</Eyebrow>
                <Input type="date" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3"><div><Eyebrow>Distance (km)</Eyebrow><Input type="number" min="0" value={form.distance} onChange={e => setForm({ ...form, distance: e.target.value })} placeholder="0" /></div><div><Eyebrow>Visibility</Eyebrow><Select value={form.visibility} onChange={e => setForm({ ...form, visibility: e.target.value })}><option value="private">Private</option><option value="public">Public</option></Select></div></div>
            <div><Eyebrow icon={Users}>Participants</Eyebrow><Input value={form.participants} onChange={e => setForm({ ...form, participants: e.target.value })} placeholder="Names separated by commas" /></div>
            <div>
              <Eyebrow>Notes</Eyebrow>
              <Input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Highlights, plans, or memories" />
            </div>
            <div><Eyebrow icon={Camera}>Ride photo</Eyebrow><Input value={form.photoUrl.startsWith("data:") ? "Photo selected" : form.photoUrl} onChange={e => setForm({ ...form, photoUrl: e.target.value })} placeholder="Photo URL (optional)" /><input type="file" accept="image/*" onChange={e => readPhotoFile(e, "photoUrl", setForm)} className="w-full text-xs mt-2" style={{ color: T.muted }} /></div>
            <div>
              <Eyebrow icon={Video}>YouTube link</Eyebrow>
              <Input value={form.youtubeUrl} onChange={e => setForm({ ...form, youtubeUrl: e.target.value })} placeholder="Optional" />
            </div>
            <PrimaryBtn color={T.violet} onClick={saveTrip} style={{ width: "100%", justifyContent: "center" }}>{editingRideId ? "Save changes" : "Save trip"}</PrimaryBtn>
          </div>
        </Modal>
      )}

      {showVehicle && <Modal title="Add vehicle" onClose={() => setShowVehicle(false)}><div className="space-y-3"><div><Eyebrow>Vehicle name</Eyebrow><Input autoFocus value={vehicleForm.name} onChange={e => setVehicleForm({ ...vehicleForm, name: e.target.value })} placeholder="e.g. Blue Trek" /></div><div><Eyebrow>Type</Eyebrow><Select value={vehicleForm.type} onChange={e => setVehicleForm({ ...vehicleForm, type: e.target.value })}><option value="bike">Bike</option><option value="car">Car</option></Select></div><div><Eyebrow>Details</Eyebrow><Input value={vehicleForm.details} onChange={e => setVehicleForm({ ...vehicleForm, details: e.target.value })} placeholder="Model, color, or registration" /></div><PrimaryBtn color={T.violet} onClick={addVehicle} style={{ width: "100%", justifyContent: "center" }}>Save vehicle</PrimaryBtn>{vehicles.length > 0 && <div className="space-y-2 pt-2">{vehicles.map(vehicle => <div key={vehicle.id} className="flex items-center justify-between text-sm" style={{ color: T.text }}><span>{vehicle.name} <span style={{ color: T.muted }}>({vehicle.type})</span></span><IconBtn title="Remove vehicle" danger onClick={() => updateJourneyData({ vehicles: vehicles.filter(v => v.id !== vehicle.id) })}><Trash2 size={13} /></IconBtn></div>)}</div>}</div></Modal>}
      {showClub && <Modal title="Add club" onClose={() => setShowClub(false)}><div className="space-y-3"><div><Eyebrow>Club name</Eyebrow><Input autoFocus value={clubForm.name} onChange={e => setClubForm({ ...clubForm, name: e.target.value })} placeholder="e.g. Weekend Riders" /></div><div><Eyebrow>Description</Eyebrow><Input value={clubForm.description} onChange={e => setClubForm({ ...clubForm, description: e.target.value })} placeholder="What kind of rides?" /></div><div><Eyebrow>Club logo or photo</Eyebrow><Input value={clubForm.photo?.startsWith("data:") ? "Photo selected" : (clubForm.photo || "")} onChange={e => setClubForm({ ...clubForm, photo: e.target.value })} placeholder="Photo URL (optional)" /><input type="file" accept="image/*" onChange={e => readPhotoFile(e, "photo", setClubForm)} className="w-full text-xs mt-2" style={{ color: T.muted }} /></div><Select value={clubForm.visibility || "private"} onChange={e => setClubForm({ ...clubForm, visibility: e.target.value })}><option value="private">Private</option><option value="public">Public</option></Select><PrimaryBtn color={T.violet} onClick={addClub} style={{ width: "100%", justifyContent: "center" }}>Save club</PrimaryBtn></div></Modal>}
    </div>
  );
}

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: LayoutGrid, color: T.brass },
  { id: "earn", label: "Earn", icon: BriefcaseBusiness, color: T.teal },
  { id: "habits", label: "Habits", icon: Flame, color: T.brass },
  { id: "tasks", label: "Tasks", icon: ListTodo, color: T.sky },
  { id: "goals", label: "Goals", icon: Target, color: T.violet },
  { id: "finance", label: "Finance", icon: Wallet, color: T.teal },
  { id: "nutrition", label: "Nutrition", icon: Utensils, color: T.gold },
  { id: "learning", label: "Learning", icon: GraduationCap, color: T.violet },
  { id: "relationships", label: "Network", icon: Users, color: T.coral },
  { id: "memories", label: "Memories", icon: Route, color: T.violet },
  { id: "journal", label: "Journal", icon: BookOpen, color: T.gold },
];

const SETTINGS_NAV = { id: "settings", label: "Settings", icon: Settings2, color: T.muted };

function LifeOSApp({ user, onLogout, onDeleteAccount }) {
  const [tab, setTab] = useState("dashboard");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [habits, setHabits, hLoaded] = usePersisted("lifeos:habits", EMPTY_HABITS);
  const [goals, setGoals, gLoaded] = usePersisted("lifeos:goals", EMPTY_GOALS);
  const [tx, setTx, tLoaded] = usePersisted("lifeos:transactions", EMPTY_TX);
  const [workouts, setWorkouts, wLoaded] = usePersisted("lifeos:workouts", EMPTY_WORKOUTS);
  const [weight, setWeight, wgLoaded] = usePersisted("lifeos:weight", EMPTY_WEIGHT);
  const [tasks, setTasks, tkLoaded] = usePersisted("lifeos:tasks", EMPTY_TASKS);
  const [journal, setJournal, jLoaded] = usePersisted("lifeos:journal", EMPTY_JOURNAL);
  const [integrations, setIntegrations, iLoaded] = usePersisted("lifeos:integrations", EMPTY_INTEGRATIONS);
  const [schedule, setSchedule, scLoaded] = usePersisted("lifeos:schedule", EMPTY_SCHEDULE);
  const [vitals, setVitals, vLoaded] = usePersisted("lifeos:vitals", EMPTY_VITALS);
  const [profile, setProfile, pLoaded] = usePersisted("lifeos:profile", EMPTY_PROFILE);
  const [scoreLog, setScoreLog, slLoaded] = usePersisted("lifeos:scoreLog", {});
  const [calorieLog, setCalorieLog, clLoaded] = usePersisted("lifeos:calorieLog", EMPTY_CALORIELOG);
  const [waterLog, setWaterLog, wtLoaded] = usePersisted("lifeos:waterLog", EMPTY_WATERLOG);
  const [favoriteMeals, setFavoriteMeals, fmLoaded] = usePersisted("lifeos:favoriteMeals", []);
  const [learningItems, setLearningItems, liLoaded] = usePersisted("lifeos:learningItems", []);
  const [people, setPeople, ppLoaded] = usePersisted("lifeos:people", []);
  const [trips, setTrips, trLoaded] = usePersisted("lifeos:trips", []);
  const [journeyData, setJourneyData, jdLoaded] = usePersisted("lifeos:journeyData", { vehicles: [], clubs: [] });
  const [budgets, setBudgets, bLoaded] = usePersisted("lifeos:budgets", EMPTY_BUDGETS);
  const [savingsGoals, setSavingsGoals, sgLoaded] = usePersisted("lifeos:savingsGoals", EMPTY_SAVINGS_GOALS);
  const [memories, setMemories, mLoaded] = usePersisted("lifeos:memories", EMPTY_MEMORIES);
  const [waterIntake, setWaterIntake, wiLoaded] = usePersisted("lifeos:waterIntake", []);
  const [macroLog, setMacroLog, mlLoaded] = usePersisted("lifeos:macroLog", []);
  const [dashboardOrder, setDashboardOrder, doLoaded] = usePersisted("lifeos:dashboardOrder", DEFAULT_DASHBOARD_ORDER);
  const [hiddenWidgets, setHiddenWidgets, hwLoaded] = usePersisted("lifeos:dashboardHiddenWidgets", []);
  const [defaultDashboardLayout, setDefaultDashboardLayout, dLayoutLoaded] = usePersisted("lifeos:defaultDashboardLayout", DEFAULT_DASHBOARD_LAYOUT);
  const [assistantMessages, setAssistantMessages, amLoaded] = usePersisted("lifeos:assistantMessages", []);
  const [lastBriefingDate, setLastBriefingDate, lbLoaded] = usePersisted("lifeos:lastBriefingDate", "");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [quickAddType, setQuickAddType] = useState(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const dataMigrationApplied = useRef(false);
  const remoteDataInitialized = useRef(false);
  const remoteDataReady = useRef(false);
  const cloudSnapshot = useRef(null);

  useEffect(() => {
    let listener;
    CapacitorApp.addListener("backButton", ({ canGoBack }) => {
      if (mobileMoreOpen) setMobileMoreOpen(false);
      else if (tab !== "dashboard") setTab("dashboard");
      else if (canGoBack) window.history.back();
      else CapacitorApp.exitApp();
    }).then(handle => { listener = handle; });
    return () => { listener?.remove(); };
  }, [mobileMoreOpen, tab]);
  const remoteUpdatedAt = useRef(null);
  const lastSaved = useRef(null);  // what the server had after the last load or save

  const showToast = (message, type = "info", action) => {
    const id = uid();
    setToasts(prev => [...prev, { id, message, type, action: action ? { ...action, onClick: () => { action.onClick(); removeToast(id); } } : undefined }]);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const ready = hLoaded && gLoaded && tLoaded && wLoaded && wgLoaded && tkLoaded && jLoaded && iLoaded && scLoaded && vLoaded && pLoaded && slLoaded && clLoaded && wtLoaded && fmLoaded && liLoaded && ppLoaded && trLoaded && jdLoaded && bLoaded && sgLoaded && mLoaded && wiLoaded && mlLoaded && doLoaded && hwLoaded && dLayoutLoaded && amLoaded && lbLoaded;

  useEffect(() => {
    if (!ready) return;
    try { setOnboardingOpen(!JSON.parse(localStorage.getItem(onboardingStorageKey(user.id)) || "null")?.completed); }
    catch { setOnboardingOpen(true); }
  }, [ready, user.id]);

  useEffect(() => {
    if (!ready || dataMigrationApplied.current) return;
    dataMigrationApplied.current = true;
    setHabits(current => current.map(normalizeHabit));
    setTasks(current => current.map(normalizeTask));
    setTx(current => current.map(normalizeTransaction));
    setLearningItems(current => current.map(normalizeLearningItem));
    setCalorieLog(current => current.map(normalizeNutritionEntry));
    setMacroLog(current => current.map(normalizeNutritionEntry));
  }, [ready, setHabits, setTasks, setTx, setLearningItems, setCalorieLog, setMacroLog]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(o => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const paletteActions = [
    ...NAV.map(n => ({ label: `Go to ${n.label}`, group: "Navigate", icon: n.icon, color: n.color, run: () => setTab(n.id) })),
    { label: "Go to Settings", group: "Navigate", icon: Settings2, color: T.muted, run: () => setTab("settings") },
    { label: "Mark a habit complete", group: "Habits", icon: Flame, color: T.brass, run: () => setTab("habits") },
    { label: "Add a task", group: "Tasks", icon: ListTodo, color: T.sky, run: () => setTab("tasks") },
    { label: "Log a transaction", group: "Finance", icon: Wallet, color: T.teal, run: () => setTab("finance") },
    { label: "Log a meal", group: "Nutrition", icon: Utensils, color: T.gold, run: () => setTab("nutrition") },
    { label: "Write in journal", group: "Journal", icon: BookOpen, color: T.gold, run: () => setTab("journal") },
    { label: "Add a goal", group: "Goals", icon: Target, color: T.violet, run: () => setTab("goals") },
  ];

  const allData = { habits, goals, transactions: tx, workouts, weight, tasks, journal, integrations, schedule, vitals, profile, scoreLog, calorieLog, waterLog, favoriteMeals, learningItems, people, trips, journeyData, budgets, savingsGoals, memories, waterIntake, macroLog, dashboardOrder, hiddenWidgets, defaultDashboardLayout, exportedAt: new Date().toISOString() };
  const quickAddActions = { habits, setHabits, goals, setGoals, tasks, setTasks, tx, setTx, calorieLog, setCalorieLog, learningItems, setLearningItems, journal, setJournal, memories, setMemories, people, setPeople, persistRecord: (module, record) => dataApi.create(module, record) };
  const removeCloudRecord = (module, item) => item?.id ? dataApi.remove(module, item.id).catch(error => console.error(`Failed to delete ${module} record:`, error.message)) : Promise.resolve();

  const restoreSnapshot = (snapshot) => {
    const setters = { habits: setHabits, goals: setGoals, tx: setTx, transactions: setTx, workouts: setWorkouts, weight: setWeight, tasks: setTasks, journal: setJournal, integrations: setIntegrations, schedule: setSchedule, vitals: setVitals, profile: setProfile, scoreLog: setScoreLog, calorieLog: setCalorieLog, waterLog: setWaterLog, favoriteMeals: setFavoriteMeals, learningItems: setLearningItems, people: setPeople, trips: setTrips, journeyData: setJourneyData, budgets: setBudgets, savingsGoals: setSavingsGoals, memories: setMemories, waterIntake: setWaterIntake, macroLog: setMacroLog, dashboardOrder: setDashboardOrder, hiddenWidgets: setHiddenWidgets, defaultDashboardLayout: setDefaultDashboardLayout };
    Object.entries(snapshot).forEach(([key, value]) => setters[key]?.(value));
  };

  useEffect(() => {
    if (!ready || remoteDataInitialized.current) return;
    remoteDataInitialized.current = true;
    dataApi.load().then(({ data, updatedAt }) => {
      remoteUpdatedAt.current = updatedAt;
      if (data) { lastSaved.current = data; restoreSnapshot(data); }
      else {
        const hasLocalData = [tasks, habits, goals, tx, journal, memories, people, calorieLog, learningItems].some(items => items?.length);
        const shouldImport = !hasLocalData || window.confirm("Import your existing local LifeOS data into this account? Choose Cancel to start fresh.");
        if (shouldImport) dataApi.save(allData, remoteUpdatedAt.current).then(result => { remoteUpdatedAt.current = result.updatedAt; }).catch(error => console.error("Initial LifeOS sync failed:", error.message));
        else {
          // Save an empty state first, so the reload does not ask again.
          dataApi.save({}).then(() => {
            Object.keys(localStorage).filter(key => key.startsWith("lifeos:") && key !== "lifeos:sessionToken" && !key.startsWith("lifeos:onboarding:")).forEach(key => localStorage.removeItem(key));
            window.location.reload();
          }).catch(error => console.error("Starting fresh failed:", error.message));
          return;
        }
      }
      remoteDataReady.current = true;
    }).catch(error => console.error("LifeOS data load failed:", error.message));
  }, [ready, user.id]);

  useEffect(() => {
    if (!ready || !remoteDataReady.current) return undefined;
    // An open but idle tab must not save its old copy over newer data from another device.
    if (JSON.stringify(allData) === JSON.stringify(lastSaved.current)) return undefined;
    const timer = setTimeout(() => dataApi.save(allData, remoteUpdatedAt.current).then(result => { remoteUpdatedAt.current = result.updatedAt; lastSaved.current = allData; }).catch(error => {
      if (error.status !== 409 || !error.data) { console.error("LifeOS sync failed:", error.message); return; }
      const merged = mergeSnapshot(lastSaved.current, allData, error.data);
      remoteUpdatedAt.current = error.updatedAt;
      lastSaved.current = error.data;
      restoreSnapshot(merged);
    }), 700);
    return () => clearTimeout(timer);
  }, [ready, user.id, allData]);

  useEffect(() => {
    if (!ready || !remoteDataReady.current) return;
    const collections = { tasks, habits, goals, transactions: tx, macroLog, learningItems, journal, memories, people };
    if (!cloudSnapshot.current) { cloudSnapshot.current = collections; return; }
    Object.entries(collections).forEach(([module, records]) => {
      const previous = cloudSnapshot.current[module] || [];
      const previousById = new Map(previous.filter(record => record?.id).map(record => [String(record.id), record]));
      const currentById = new Map((records || []).filter(record => record?.id).map(record => [String(record.id), record]));
      currentById.forEach((record, id) => {
        const oldRecord = previousById.get(id);
        if (!oldRecord) dataApi.create(module, record).catch(error => console.error(`Failed to create ${module} record:`, error.message));
        else if (JSON.stringify(oldRecord) !== JSON.stringify(record)) dataApi.update(module, id, record).catch(error => console.error(`Failed to update ${module} record:`, error.message));
      });
      previousById.forEach((_record, id) => { if (!currentById.has(id)) dataApi.remove(module, id).catch(error => console.error(`Failed to remove ${module} record:`, error.message)); });
    });
    cloudSnapshot.current = collections;
  }, [ready, user.id, tasks, habits, goals, tx, macroLog, learningItems, journal, memories, people]);

  const offerUndo = (message, restore) => showToast(message, "info", { label: "Undo", onClick: restore });

  const resetAllAppData = () => {
    const snapshot = { habits, goals, tx, workouts, weight, tasks, journal, integrations, schedule, vitals, profile, scoreLog, calorieLog, waterLog, favoriteMeals, learningItems, people, trips, journeyData, budgets, savingsGoals, memories, waterIntake, macroLog, dashboardOrder, hiddenWidgets, defaultDashboardLayout };
    setHabits(EMPTY_HABITS);
    setGoals(EMPTY_GOALS);
    setTx(EMPTY_TX);
    setWorkouts(EMPTY_WORKOUTS);
    setWeight(EMPTY_WEIGHT);
    setTasks(EMPTY_TASKS);
    setJournal(EMPTY_JOURNAL);
    setIntegrations(EMPTY_INTEGRATIONS);
    setSchedule(EMPTY_SCHEDULE);
    setVitals(EMPTY_VITALS);
    setProfile(EMPTY_PROFILE);
    setScoreLog({});
    setCalorieLog(EMPTY_CALORIELOG);
    setWaterLog(EMPTY_WATERLOG);
    setFavoriteMeals([]);
    setLearningItems([]);
    setPeople([]);
    setTrips([]);
    setJourneyData({ vehicles: [], clubs: [] });
    setBudgets(EMPTY_BUDGETS);
    setSavingsGoals(EMPTY_SAVINGS_GOALS);
    setMemories(EMPTY_MEMORIES);
    setWaterIntake(EMPTY_WATER_INTAKE);
    setMacroLog(EMPTY_MACRO_LOG);
    setDashboardOrder(DEFAULT_DASHBOARD_ORDER);
    setHiddenWidgets([]);
    setDefaultDashboardLayout(DEFAULT_DASHBOARD_LAYOUT);
    setTab("dashboard");
    setPaletteOpen(false);
    offerUndo("All LifeOS data cleared.", () => restoreSnapshot(snapshot));
  };

  const clearModuleData = (moduleId) => {
    const snapshots = {
      dashboard: { dashboardOrder, hiddenWidgets, defaultDashboardLayout },
      habits: { habits }, tasks: { tasks }, goals: { goals },
      finance: { tx, budgets, savingsGoals },
      nutrition: { calorieLog, waterLog, waterIntake, macroLog },
      learning: { learningItems }, relationships: { people }, memories: { memories }, journal: { journal },
    };
    if (moduleId === "dashboard") {
      setDashboardOrder(DEFAULT_DASHBOARD_ORDER);
      setHiddenWidgets([]);
      setDefaultDashboardLayout(DEFAULT_DASHBOARD_LAYOUT);
    }
    if (moduleId === "habits") setHabits(EMPTY_HABITS);
    if (moduleId === "tasks") setTasks(EMPTY_TASKS);
    if (moduleId === "goals") setGoals(EMPTY_GOALS);
    if (moduleId === "finance") {
      setTx(EMPTY_TX);
      setBudgets(EMPTY_BUDGETS);
      setSavingsGoals(EMPTY_SAVINGS_GOALS);
    }
    if (moduleId === "nutrition") {
      setCalorieLog(EMPTY_CALORIELOG);
      setWaterLog(EMPTY_WATERLOG);
      setWaterIntake([]);
      setMacroLog([]);
    }
    if (moduleId === "learning") setLearningItems([]);
    if (moduleId === "relationships") setPeople([]);
    if (moduleId === "memories") setMemories(EMPTY_MEMORIES);
    if (moduleId === "journal") setJournal(EMPTY_JOURNAL);
    offerUndo(`${moduleSettings[moduleId]?.name || "Module"} cleared.`, () => restoreSnapshot(snapshots[moduleId]));
  };

  const moduleSettings = {
    dashboard: { name: "Dashboard", actions: [{ id: "reset-layout", label: "Reset layout", description: "Restore the default widget order and visibility.", confirmTitle: "Reset dashboard layout?", confirmMessage: "Your custom widget order and visibility will be replaced with the default dashboard layout.", run: () => clearModuleData("dashboard") }] },
    habits: { name: "Habits", actions: [{ id: "clear-habits", label: "Clear habits", description: "Remove all habits and completion history.", run: () => clearModuleData("habits"), danger: true }] },
    tasks: { name: "Tasks", actions: [{ id: "clear-tasks", label: "Clear tasks", description: "Remove all tasks and task history.", run: () => clearModuleData("tasks"), danger: true }] },
    goals: { name: "Goals", actions: [{ id: "clear-goals", label: "Clear goals", description: "Remove all goals and progress history.", run: () => clearModuleData("goals"), danger: true }] },
    finance: { name: "Finance", actions: [{ id: "clear-finance", label: "Clear finance data", description: "Remove transactions, budgets, and savings goals.", run: () => clearModuleData("finance"), danger: true }] },
    nutrition: { name: "Nutrition", actions: [{ id: "clear-nutrition", label: "Clear nutrition logs", description: "Remove meals, water logs, and macro entries.", run: () => clearModuleData("nutrition"), danger: true }] },
    learning: { name: "Learning", actions: [{ id: "clear-learning", label: "Clear learning data", description: "Remove saved resources and study history.", run: () => clearModuleData("learning"), danger: true }] },
    relationships: { name: "Network", actions: [{ id: "clear-relationships", label: "Clear network", description: "Remove all people and relationship data.", run: () => clearModuleData("relationships"), danger: true }] },
    memories: { name: "Memories", actions: [{ id: "clear-memories", label: "Clear memories", description: "Remove all saved memories and attachments.", run: () => clearModuleData("memories"), danger: true }] },
    journal: { name: "Journal", actions: [{ id: "clear-journal", label: "Clear journal", description: "Remove all journal entries.", run: () => clearModuleData("journal"), danger: true }] },
  };

  // FIX: validate the shape of an imported backup before applying it, so a
  // corrupted or foreign JSON file can't silently break app state (and the
  // existing try/catch in SettingsModule can now actually catch bad shapes).
  const applyImport = (data) => {
    if (!data || typeof data !== "object") throw new Error("Invalid backup file — not a LifeOS export.");
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.goals)) setGoals(data.goals);
    if (Array.isArray(data.transactions)) setTx(data.transactions);
    if (Array.isArray(data.workouts)) setWorkouts(data.workouts);
    if (Array.isArray(data.weight)) setWeight(data.weight);
    if (Array.isArray(data.dashboardOrder)) setDashboardOrder(reconcileWidgetOrder(data.dashboardOrder));
    if (data.defaultDashboardLayout && typeof data.defaultDashboardLayout === "object") {
      setDefaultDashboardLayout({
        order: Array.isArray(data.defaultDashboardLayout.order) ? reconcileWidgetOrder(data.defaultDashboardLayout.order) : DEFAULT_DASHBOARD_ORDER,
        hidden: Array.isArray(data.defaultDashboardLayout.hidden) ? data.defaultDashboardLayout.hidden : [],
      });
    }
    if (Array.isArray(data.tasks)) setTasks(data.tasks);
    if (Array.isArray(data.journal)) setJournal(data.journal);
    if (data.integrations && typeof data.integrations === "object" && !Array.isArray(data.integrations)) setIntegrations(data.integrations);
    if (Array.isArray(data.schedule)) setSchedule(data.schedule);
    if (data.vitals && typeof data.vitals === "object" && !Array.isArray(data.vitals)) setVitals(data.vitals);
    if (data.profile && typeof data.profile === "object" && !Array.isArray(data.profile)) setProfile(data.profile);
    if (Array.isArray(data.calorieLog)) setCalorieLog(data.calorieLog);
    if (data.waterLog && typeof data.waterLog === "object" && !Array.isArray(data.waterLog)) setWaterLog(data.waterLog);
    if (Array.isArray(data.favoriteMeals)) setFavoriteMeals(data.favoriteMeals);
    if (Array.isArray(data.learningItems)) setLearningItems(data.learningItems);
    if (Array.isArray(data.people)) setPeople(data.people);
    if (Array.isArray(data.trips)) setTrips(data.trips);
    if (data.journeyData && typeof data.journeyData === "object" && !Array.isArray(data.journeyData)) setJourneyData(data.journeyData);
    if (Array.isArray(data.budgets)) setBudgets(data.budgets);
    if (Array.isArray(data.savingsGoals)) setSavingsGoals(data.savingsGoals);
    if (Array.isArray(data.memories)) setMemories(data.memories);
    if (Array.isArray(data.waterIntake)) setWaterIntake(data.waterIntake);
    if (Array.isArray(data.macroLog)) setMacroLog(data.macroLog);
  };

  const assistantActions = { tasks, setTasks, habits, setHabits, tx, setTx, calorieLog, setCalorieLog, journal, setJournal, goals, setGoals };

  const runAssistantTurn = async (apiMessages) => {
    const data = await callAssistantAPI(apiMessages, ASSISTANT_SYSTEM_PROMPT + "\n\nCONTEXT:\n" + buildAssistantContext({ habits, tasks, goals, tx, vitals, calorieLog, workouts, journal }));
    const toolUses = (data.content || []).filter(b => b.type === "tool_use");
    const textBlocks = (data.content || []).filter(b => b.type === "text").map(b => b.text || b.content || "").filter(Boolean).join("\n");

    if (toolUses.length > 0) {
      const actionSummaries = toolUses.map(tu => executeAssistantTool(tu.name, tu.input, assistantActions));
      setAssistantMessages(prev => [...prev, ...actionSummaries.map(s => ({ role: "action", content: s }))]);
      const toolResultsMsg = { role: "user", content: toolUses.map((tu, i) => ({ type: "tool_result", tool_use_id: tu.id, content: actionSummaries[i] })) };
      const followUp = [...apiMessages, { role: "assistant", content: data.content }, toolResultsMsg];
      return runAssistantTurn(followUp);
    }

    return textBlocks || "I'm done processing your request.";
  };

  const sendAssistantMessage = async (userText) => {
    setAssistantMessages(prev => [...prev, { role: "user", content: userText }]);
    setAssistantLoading(true);
    try {
      const history = assistantMessages.filter(m => m.role === "user" || m.role === "assistant").slice(-16).map(m => ({ role: m.role, content: m.content }));
      const reply = await runAssistantTurn([...history, { role: "user", content: userText }]);
      setAssistantMessages(prev => [...prev, { role: "assistant", content: reply }]);
    } catch (e) {
      setAssistantMessages(prev => [...prev, { role: "assistant", content: "Something went wrong reaching the assistant — try again in a moment." }]);
    } finally {
      setAssistantLoading(false);
    }
  };

  useEffect(() => {
    if (!assistantOpen || lastBriefingDate === todayStr()) return;
    setLastBriefingDate(todayStr());
    (async () => {
      setAssistantLoading(true);
      try {
        const reply = await runAssistantTurn([{ role: "user", content: "Give me a short, warm daily briefing based on my current data. Highlight the one thing most worth focusing on today." }]);
        setAssistantMessages(prev => [...prev, { role: "assistant", content: reply }]);
      } finally {
        setAssistantLoading(false);
      }
    })();
  }, [assistantOpen]);

  // Apply theme to DOM
  useEffect(() => {
    const theme = vitals.theme || "dark";
    const root = document.documentElement;
    const body = document.body;
    
    if (theme === "light") {
      root.classList.add("light-theme");
      body.style.backgroundColor = "#ffffff";
      body.style.color = "#1a1a1a";
    } else {
      root.classList.remove("light-theme");
      body.style.backgroundColor = T.bg;
      body.style.color = T.text;
    }
    
    root.style.colorScheme = theme === "auto" ? "light dark" : theme;
  }, [vitals.theme]);

  const announcedTheme = useRef(null);
  useEffect(() => {
    if (!vitals.theme) return;
    // Only announce a change, not the theme the app opens with
    const opening = announcedTheme.current === null || announcedTheme.current === vitals.theme;
    announcedTheme.current = vitals.theme;
    if (opening) return;
    const label = vitals.theme === "light" ? "Light" : vitals.theme === "auto" ? "Auto" : "Dark";
    showToast(`Theme changed to ${label}`, "success");
  }, [vitals.theme]);

  // Request notification permission and check reminders
  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  // Check for reminders every minute
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      
      // Check habits
      habits.forEach(h => {
        if (h.reminderTime && h.reminderTime === timeStr && !h.completions[today] && Notification?.permission === "granted") {
          new Notification(`Time for ${h.name}! 🔥`, { tag: h.id, requireInteraction: false });
        }
      });
      
      // Check tasks
      tasks.forEach(t => {
        if (t.reminderTime && t.reminderTime === timeStr && !t.done && Notification?.permission === "granted") {
          new Notification(`Task: ${t.text} ⏰`, { tag: t.id, requireInteraction: false });
        }
      });
    };
    const interval = setInterval(checkReminders, 60000);
    return () => clearInterval(interval);
  }, [habits, tasks]);

  // Auto-populate recurring transactions
  useEffect(() => {
    const processRecurring = () => {
      if (!Array.isArray(tx)) return;
      const haRecurring = tx.filter(t => t.recurring);
      haRecurring.forEach(t => {
        if (!t.lastProcessedDate || t.lastProcessedDate !== todayStr()) {
          const shouldAdd = t.recurringType === "monthly" ? new Date().getDate() === parseInt(t.recurringDay || "1") : true;
          if (shouldAdd && !tx.some(tr => tr.id === t.id && tr.date === todayStr())) {
            setTx(prev => [{ ...t, id: uid(), date: todayStr(), lastProcessedDate: todayStr(), recurring: false }, ...prev]);
          }
        }
      });
    };
    processRecurring();
  }, [tx]);

  const today = todayStr();

  return (
    <div style={{ background: T.bg, minHeight: "100vh", fontFamily: "Inter, sans-serif" }}>
      <style>{FONT_IMPORT}{`
        * { box-sizing: border-box; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: ${T.line}; border-radius: 4px; }
        ::selection { background: ${T.sky}55; color: ${T.text}; }
        table { width: 100%; }
        button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
          outline: 2px solid ${T.sky}; outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
        
        /* ===== LIGHT THEME (Professional & Minimalist) ===== */
        /* Clean, sophisticated, and focused on readability */
        
        html.light-theme {
          background-color: #ffffff !important;
        }
        
        html.light-theme body {
          background-color: #ffffff !important;
          color: #2d3748 !important;
        }
        
        /* Text hierarchy - professional and readable */
        html.light-theme,
        html.light-theme * {
          color: #2d3748 !important;
        }
        
        html.light-theme h1,
        html.light-theme h2,
        html.light-theme h3,
        html.light-theme h4,
        html.light-theme h5,
        html.light-theme h6 {
          color: #1a202c !important;
          font-weight: 600 !important;
        }
        
        html.light-theme button {
          color: #2d3748 !important;
        }
        
        /* Main background - pure white */
        html.light-theme [style*="background: #0E1217"],
        html.light-theme [style*="background: rgb(14, 18, 23)"] {
          background-color: #ffffff !important;
        }
        
        /* Secondary surfaces - minimal gray, maximizes whitespace */
        html.light-theme [style*="background: #1E2530"],
        html.light-theme [style*="background: rgb(30, 37, 48)"] {
          background-color: #f7fafc !important;
        }
        
        /* Tertiary surfaces */
        html.light-theme [style*="background: #171D25"],
        html.light-theme [style*="background: rgb(23, 29, 37)"] {
          background-color: #edf2f7 !important;
        }
        
        /* Borders - very subtle, minimal visual noise */
        html.light-theme [style*="border: 1px solid #2A323F"],
        html.light-theme [style*="borderRight: 1px solid #2A323F"],
        html.light-theme [style*="borderBottom: 1px solid #2A323F"],
        html.light-theme [style*="borderTop: 1px solid #2A323F"],
        html.light-theme [style*="borderLeft: 1px solid #2A323F"],
        html.light-theme [style*="border-color: #2A323F"],
        html.light-theme [style*="border-color: rgb(42, 50, 63)"] {
          border-color: #e2e8f0 !important;
        }
        
        /* Muted/secondary text - professional gray */
        html.light-theme [style*="color: #8A94A6"],
        html.light-theme [style*="color: rgb(138, 148, 166)"] {
          color: #718096 !important;
        }
        
        /* Form elements - clean and minimal */
        html.light-theme input,
        html.light-theme select,
        html.light-theme textarea {
          background-color: #ffffff !important;
          color: #1a202c !important;
          border-color: #cbd5e0 !important;
        }
        
        html.light-theme input:focus,
        html.light-theme select:focus,
        html.light-theme textarea:focus {
          background-color: #ffffff !important;
          border-color: #4299e1 !important;
          box-shadow: 0 0 0 1px #4299e1 !important;
        }
        
        html.light-theme input::placeholder,
        html.light-theme textarea::placeholder {
          color: #a0aec0 !important;
        }
        
        /* Muted accent colors for professional look */
        html.light-theme [style*="color: #E8A33D"] {
          color: #d69e2e !important;
        }
        html.light-theme [style*="color: #4FD1C5"] {
          color: #48bb78 !important;
        }
        html.light-theme [style*="color: #FF7A6B"] {
          color: #f56565 !important;
        }
        html.light-theme [style*="color: #9B8CFF"] {
          color: #805ad5 !important;
        }
        html.light-theme [style*="color: #5B8DEF"] {
          color: #4299e1 !important;
        }
        html.light-theme [style*="color: #F2B84B"] {
          color: #ed8936 !important;
        }
        
        /* Links - subtle and professional */
        html.light-theme a {
          color: #2d3748 !important;
        }
        
        /* Minimal shadows for depth */
        html.light-theme [style*="boxShadow"] {
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05) !important;
        }

        /* ===== ANIMATIONS ===== */
        @keyframes slideIn {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* Tab transitions */
        [data-tab-content] {
          animation: slideDown 0.3s ease-out;
        }

        /* Button hover transitions */
        button, [role="button"] {
          transition: all 0.2s ease-out;
        }

        button:hover:not(:disabled),
        [role="button"]:hover {
          transform: translateY(-1px);
        }

        /* Modal animations */
        [role="dialog"] {
          animation: fadeIn 0.25s ease-out;
        }

        /* List item animations */
        li {
          animation: slideDown 0.2s ease-out;
        }

        /* Dark mode accent refinements */
        /* Enhance brass for better visibility in dark mode */
        :root:not(.light-theme) [style*="color: #E8A33D"],
        :root:not(.light-theme) [style*="#E8A33D"] {
          filter: brightness(1.15) saturate(1.1);
        }

        /* Enhance teal for better visibility in dark mode */
        :root:not(.light-theme) [style*="color: #4FD1C5"],
        :root:not(.light-theme) [style*="#4FD1C5"] {
          filter: brightness(1.1) saturate(1.05);
        }

        /* Enhance sky for better contrast */
        :root:not(.light-theme) [style*="color: #5B8DEF"],
        :root:not(.light-theme) [style*="#5B8DEF"] {
          filter: brightness(1.12);
        }

      `}</style>

      <ToastContainer toasts={toasts} removeToast={removeToast} />
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <div className="hidden md:flex flex-col w-60 shrink-0 p-4 md:sticky md:top-0 md:h-screen md:overflow-y-auto" style={{ borderRight: `1px solid ${T.line}` }}>
          <div className="flex items-center gap-2.5 px-2 py-3 mb-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: `linear-gradient(135deg, ${GRAD[T.brass][0]}, ${GRAD[T.brass][1]})`, boxShadow: glow(T.brass, 0.4) }}
            >
              <Sparkles size={16} color="#14161C" />
            </div>
            <div style={{ fontFamily: "Fraunces, serif", fontSize: 19, color: T.text, letterSpacing: "-0.01em" }}>LifeOS</div>
          </div>

          <button
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm mb-4 transition-colors"
            style={{ background: T.surface2, color: T.muted, border: `1px solid ${T.line}` }}
          >
            <Search size={15} />
            <span className="flex-1 text-left">Search</span>
            <span className="text-xs px-1.5 py-0.5 rounded" style={{ border: `1px solid ${T.line}` }}>⌘K</span>
          </button>
          <button
            onClick={() => setQuickAddType("task")}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold mb-4"
            style={{ background: `${T.brass}20`, color: T.brass, border: `1px solid ${T.brass}55` }}
          >
            <Plus size={16} /> Quick Add
          </button>

          <nav className="flex-1 space-y-0.5">
            {NAV.map(n => {
              const Icon = n.icon;
              const active = tab === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => setTab(n.id)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
                  style={{
                    background: active ? T.surface2 : "transparent",
                    color: active ? T.text : T.muted,
                    boxShadow: active ? `inset 2px 0 0 ${n.color}, 0 0 20px -8px ${n.color}66` : "none",
                  }}
                  onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = T.surface2 + "88"; }}
                  onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
                >
                  <Icon size={17} color={active ? n.color : T.muted} />
                  {n.label}
                </button>
              );
            })}
          </nav>
          <button
            onClick={() => setTab("settings")}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all mb-2"
            style={{
              background: tab === "settings" ? T.surface2 : "transparent",
              color: tab === "settings" ? T.text : T.muted,
              boxShadow: tab === "settings" ? `inset 2px 0 0 ${T.muted}` : "none",
            }}
          >
            <Settings2 size={17} color={T.muted} /> Settings
          </button>
          <div className="px-3 py-2 text-xs" style={{ color: T.muted }}>
            Data is saved automatically.
          </div>
          <div className="mt-2 pt-3 px-2" style={{ borderTop: `1px solid ${T.line}` }}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full flex items-center justify-center font-semibold" style={{ background: `${T.teal}24`, color: T.teal }}>{user.name?.[0]?.toUpperCase() || "U"}</div>
              <div className="min-w-0"><div className="text-sm font-semibold truncate" style={{ color: T.text }}>{user.name}</div><div className="text-xs truncate" style={{ color: T.muted }}>{user.email}</div></div>
            </div>
            <button onClick={() => setTab("settings")} className="w-full text-left text-xs py-1.5" style={{ color: T.muted }}>Account settings</button>
            <button onClick={onLogout} className="w-full text-left text-xs py-1.5" style={{ color: T.coral }}>Log out</button>
          </div>
        </div>

        {/* Mobile bottom nav */}
        {mobileMoreOpen && <div className="md:hidden fixed bottom-[4.25rem] left-3 right-3 z-40 grid grid-cols-2 gap-2 p-3 rounded-2xl" style={{ background: T.surface2, border: `1px solid ${T.line}`, boxShadow: "0 12px 40px rgba(0,0,0,.35)" }}>{NAV.filter(n => !["dashboard", "tasks", "habits", "finance"].includes(n.id)).concat(SETTINGS_NAV).map(n => { const Icon = n.icon; return <button key={n.id} onClick={() => { setTab(n.id); setMobileMoreOpen(false); }} className="flex items-center gap-2 p-3 rounded-xl text-sm text-left" style={{ background: tab === n.id ? `${n.color}22` : T.surface, color: tab === n.id ? n.color : T.text }}><Icon size={16} />{n.label}</button>; })}</div>}
        <div className="mobile-nav md:hidden fixed bottom-0 left-0 right-0 z-40 flex justify-around py-2 px-1" style={{ background: T.surface, borderTop: `1px solid ${T.line}` }}>
          <button onClick={() => setQuickAddType("task")} className="flex flex-col items-center gap-0.5 px-3 py-1 shrink-0" style={{ color: T.brass }}>
            <Plus size={18} />
            <span style={{ fontSize: 10 }}>Quick Add</span>
          </button>
          {[NAV.find(n => n.id === "dashboard"), NAV.find(n => n.id === "tasks"), NAV.find(n => n.id === "habits"), NAV.find(n => n.id === "finance")].map(n => {
            const Icon = n.icon;
            const active = tab === n.id;
            return (
              <button key={n.id} onClick={() => setTab(n.id)} className="flex flex-col items-center gap-0.5 px-3 py-1 shrink-0">
                <Icon size={18} color={active ? n.color : T.muted} />
                <span style={{ fontSize: 10, color: active ? T.text : T.muted }}>{n.label}</span>
              </button>
            );
          })}
          <button onClick={() => setMobileMoreOpen(open => !open)} className="flex flex-col items-center gap-0.5 px-3 py-1 shrink-0"><MoreHorizontal size={18} color={mobileMoreOpen ? T.brass : T.muted} /><span style={{ fontSize: 10, color: mobileMoreOpen ? T.text : T.muted }}>More</span></button>
        </div>

        {/* Main content */}
        <div className="mobile-main flex-1 p-3 md:p-8 pb-24 md:pb-8 max-w-6xl mx-auto w-full">
          <button
            onClick={() => setPaletteOpen(true)}
            className="md:hidden w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm mb-4"
            style={{ background: T.surface2, color: T.muted, border: `1px solid ${T.line}` }}
          >
            <Search size={15} /> Search or run a quick action…
          </button>
          {!ready ? (
            <div style={{ color: T.muted }}>Loading LifeOS…</div>
          ) : (
            <>
              {tab !== "settings" && moduleSettings[tab] && (
                <ModuleSettingsMenu
                  moduleName={moduleSettings[tab].name}
                  actions={moduleSettings[tab].actions}
                />
              )}
              {tab !== "dashboard" && (
                <button
                  onClick={() => setTab("dashboard")}
                  className="flex items-center gap-1.5 mb-4 text-sm font-medium transition-colors"
                  style={{ color: T.muted }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = T.text)}
                  onMouseLeave={(e) => (e.currentTarget.style.color = T.muted)}
                >
                  <ChevronLeft size={18} /> Back
                </button>
              )}
              {tab === "dashboard" && (
                <Dashboard
                  habits={habits} setHabits={setHabits}
                  goals={goals}
                  setGoals={setGoals}
                  tx={tx}
                  workouts={workouts}
                  tasks={tasks} setTasks={setTasks}
                  journal={journal}
                  schedule={schedule} setSchedule={setSchedule}
                  vitals={vitals} setVitals={setVitals}
                  profile={profile} setProfile={setProfile}
                  scoreLog={scoreLog} setScoreLog={setScoreLog}
                  calorieLog={calorieLog} setCalorieLog={setCalorieLog}
                  macroLog={macroLog}
                  waterIntake={waterIntake}
                  learningItems={learningItems}
                  people={people}
                  onQuickAdd={setQuickAddType}
                  waterLog={waterLog} setWaterLog={setWaterLog}
                  dashboardOrder={dashboardOrder} setDashboardOrder={setDashboardOrder}
                  hiddenWidgets={hiddenWidgets} setHiddenWidgets={setHiddenWidgets}
                  defaultDashboardLayout={defaultDashboardLayout} setDefaultDashboardLayout={setDefaultDashboardLayout}
                  setTab={setTab}
                />
              )}
              {tab === "earn" && <EarnModule onLogIncome={lead => { const amount = window.prompt(`Amount received from ${lead.business} (₹):`, "1000"); const value = Number(amount); if (amount !== null && Number.isFinite(value) && value > 0) { setTx(prev => [{ id: `earn-${Date.now()}`, date: todayStr(), type: "income", category: "Freelance", amount: value, note: `${lead.business} — content pack` }, ...prev]); setTab("finance"); } }} />}
              {tab === "habits" && <HabitsModule habits={habits} setHabits={setHabits} goals={goals} onDelete={habit => { removeCloudRecord("habits", habit); offerUndo("Habit deleted.", () => setHabits(prev => [habit, ...prev])); }} />}
              {tab === "tasks" && <TasksModule tasks={tasks} setTasks={setTasks} goals={goals} setGoals={setGoals} onDelete={task => { removeCloudRecord("tasks", task); offerUndo("Task deleted.", () => setTasks(prev => [task, ...prev])); }} />}
              {tab === "goals" && <GoalsModule goals={goals} setGoals={setGoals} habits={habits} tasks={tasks} learningItems={learningItems} tx={tx} calorieLog={calorieLog} macroLog={macroLog} onDelete={goal => { removeCloudRecord("goals", goal); offerUndo("Goal deleted.", () => setGoals(prev => [goal, ...prev])); }} />}
              {tab === "finance" && <FinanceModule tx={tx} setTx={setTx} budgets={budgets} setBudgets={setBudgets} savingsGoals={savingsGoals} setSavingsGoals={setSavingsGoals} goals={goals} onDelete={item => { removeCloudRecord("transactions", item); offerUndo("Transaction deleted.", () => setTx(prev => [item, ...prev])); }} />}
              {tab === "nutrition" && <UnifiedNutritionModule waterIntake={waterIntake} setWaterIntake={setWaterIntake} macroLog={macroLog} setMacroLog={setMacroLog} vitals={vitals} setVitals={setVitals} workouts={workouts} availableGoals={goals} onDelete={item => item && (removeCloudRecord("macroLog", item), offerUndo("Meal deleted.", () => setMacroLog(prev => [item, ...prev])))} />}
              {tab === "learning" && <LearningModule items={learningItems} setItems={setLearningItems} goals={goals} onDelete={item => { removeCloudRecord("learningItems", item); offerUndo("Learning resource deleted.", () => setLearningItems(prev => [item, ...prev])); }} />}
              {tab === "relationships" && <RelationshipsModule people={people} setPeople={setPeople} onDelete={item => { removeCloudRecord("people", item); offerUndo("Person removed.", () => setPeople(prev => [item, ...prev])); }} />}
              {tab === "memories" && <MemoriesModule memories={memories} setMemories={setMemories} onDelete={item => { removeCloudRecord("memories", item); offerUndo("Memory deleted.", () => setMemories(prev => [item, ...prev])); }} />}
              {tab === "journal" && <JournalModule journal={journal} setJournal={setJournal} onDelete={item => { removeCloudRecord("journal", item); offerUndo("Journal entry deleted.", () => setJournal(prev => [item, ...prev])); }} />}
              {tab === "settings" && <SettingsModule allData={allData} applyImport={applyImport} integrations={integrations} setIntegrations={setIntegrations} workouts={workouts} setWorkouts={setWorkouts} resetAllAppData={resetAllAppData} vitals={vitals} setVitals={setVitals} user={user} onDeleteAccount={onDeleteAccount} onLogout={onLogout} onReplayOnboarding={() => setOnboardingOpen(true)} />}
            </>
          )}
        </div>
      </div>
      {quickAddType && <QuickAddModal initialType={quickAddType} actions={quickAddActions} onSuccess={showToast} onClose={() => setQuickAddType(null)} />}
      {onboardingOpen && <LifeOSOnboarding user={user} profile={profile} setProfile={setProfile} onComplete={() => setOnboardingOpen(false)} onSkip={() => setOnboardingOpen(false)} />}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={paletteActions} />
    </div>
  );
}

export default function LifeOS() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    authApi.session().then(result => setUser(result.user)).catch(() => setUser(null)).finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => { if (user) flushDataSyncQueue().catch(() => {}); }, [user]);

  const logout = async () => {
    await authApi.logout().catch(() => {});
    clearDataSyncQueue();
    Object.keys(localStorage).filter(key => key.startsWith("lifeos:") && !key.startsWith("lifeos:onboarding:")).forEach(key => localStorage.removeItem(key));
    setUser(null);
    window.history.replaceState({}, "", "/login");
  };

  const deleteAccount = async () => {
    await authApi.deleteAccount();
    clearDataSyncQueue();
    Object.keys(localStorage).filter(key => key.startsWith("lifeos:") && !key.startsWith("lifeos:onboarding:")).forEach(key => localStorage.removeItem(key));
    localStorage.removeItem(onboardingStorageKey(user.id));
    setUser(null);
    window.history.replaceState({}, "", "/login");
  };

  if (authLoading) return <div className="min-h-screen flex items-center justify-center" style={{ background: T.bg, color: T.muted }}>Restoring your LifeOS session…</div>;
  if (!user) return <AuthScreen onAuthenticated={setUser} />;
  return (
    <ErrorBoundary>
      <LifeOSApp user={user} onLogout={logout} onDeleteAccount={deleteAccount} />
    </ErrorBoundary>
  );
}

