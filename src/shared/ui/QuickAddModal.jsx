import React, { useState } from "react";
import { T, Modal, Eyebrow, Input, Select, PrimaryBtn } from "./primitives";
import { normalizeNutritionEntry, normalizeTask, normalizeHabit, normalizeLearningItem, normalizeTransaction } from "../models/lifeosData";

const uid = () => Math.random().toString(36).slice(2, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const RECENT_CATEGORIES_KEY = "lifeos:quickAddRecentCategories";
const RECENT_GOALS_KEY = "lifeos:quickAddRecentGoals";
const readRecent = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
};

const TYPES = [
  { id: "task", label: "Task" },
  { id: "habit", label: "Habit" },
  { id: "goal", label: "Goal" },
  { id: "expense", label: "Expense" },
  { id: "meal", label: "Meal" },
  { id: "learning", label: "Learning session" },
  { id: "journal", label: "Journal" },
  { id: "memory", label: "Memory" },
  { id: "person", label: "Person" },
];

export function QuickAddModal({ initialType = "task", onClose, actions, onSuccess }) {
  const [type, setType] = useState(initialType);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [mood, setMood] = useState("3");
  const [recentCategories, setRecentCategories] = useState(() => readRecent(RECENT_CATEGORIES_KEY, ["Food", "Transport", "Shopping", "Health", "Other"]));
  const [category, setCategory] = useState(() => readRecent(RECENT_CATEGORIES_KEY, ["Other"])[0] || "Other");
  const [relationship, setRelationship] = useState("Friend");
  const [goalId, setGoalId] = useState("");
  const [recentGoalIds, setRecentGoalIds] = useState(() => readRecent(RECENT_GOALS_KEY, []));
  const [dueDate, setDueDate] = useState(todayStr());
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim()) {
      setError("Add a name or short description first.");
      return;
    }
    if ((type === "expense" || type === "meal") && (!Number.isFinite(Number(amount)) || Number(amount) <= 0)) {
      setError(type === "expense" ? "Enter an amount first." : "Enter the meal calories first.");
      return;
    }
    if (type === "learning" && (!Number.isFinite(Number(minutes)) || Number(minutes) <= 0)) {
      setError("Enter study minutes first.");
      return;
    }
    const today = todayStr();
    const syncJobs = [];
    const sync = (module, record) => { if (actions.persistRecord) syncJobs.push(actions.persistRecord(module, record)); };
    if (type === "task") { const record = normalizeTask({ id: uid(), text: name.trim(), quadrant: "not_urgent-important", done: false, dueDate, recurrence: "none", goalId, tags: [], subtasks: [], notes: "", links: [] }); actions.setTasks([record, ...actions.tasks]); sync("tasks", record); }
    if (type === "habit") { const record = normalizeHabit({ id: uid(), name: name.trim(), icon: "✨", color: T.brass, category: "other", impactWeight: 3, reminderTime: "", archived: false, completions: {}, goalId }); actions.setHabits([record, ...actions.habits]); sync("habits", record); }
    if (type === "goal") { const record = { id: uid(), title: name.trim(), category: "Personal", priority: "Medium", targetDate: dueDate, progress: 0, milestones: [], archived: false, pinned: false, linkedHabitIds: [], linkedTaskIds: [], notes: "", links: [], progressHistory: [{ date: today, progress: 0 }] }; actions.setGoals([record, ...actions.goals]); sync("goals", record); }
    if (type === "expense") { const record = normalizeTransaction({ id: uid(), date: today, type: "expense", category, amount: Number(amount), note: name.trim(), goalId }); actions.setTx([record, ...actions.tx]); sync("transactions", record); }
    if (type === "meal") { const record = normalizeNutritionEntry({ id: uid(), date: today, name: name.trim(), mealType: "snack", time: new Date().toTimeString().slice(0, 5), calories: Number(amount), protein: 0, carbs: 0, fats: 0, goalId }); actions.setCalorieLog([record, ...actions.calorieLog]); sync("calorieLog", record); }
    if (type === "learning") {
      const existing = actions.learningItems.find(item => item.title.toLowerCase() === name.trim().toLowerCase());
      if (existing) actions.setLearningItems(actions.learningItems.map(item => item.id === existing.id ? { ...item, goalId: goalId || item.goalId || "", sessions: [...(item.sessions || []), { id: uid(), date: today, minutes: Number(minutes), note: "Quick add" }] } : item));
      else { const record = normalizeLearningItem({ id: uid(), title: name.trim(), type: "Course", provider: "", category: "programming", status: "in_progress", progress: 0, targetDate: "", expiryDate: "", totalHours: 0, notes: "", links: [], sessions: [{ id: uid(), date: today, minutes: Number(minutes), note: "Quick add" }], createdAt: today, startedAt: today, completedAt: null, goalId }); actions.setLearningItems([record, ...actions.learningItems]); sync("learningItems", record); }
    }
    if (type === "journal") { const record = { id: uid(), date: today, mood: Number(mood), text: name.trim() }; actions.setJournal([record, ...actions.journal.filter(entry => entry.date !== today)]); sync("journal", record); }
    if (type === "memory") { const record = { id: uid(), title: name.trim(), description: "", date: dueDate, location: "", mood: "", category: "everyday", people: [], tags: [], photo: "", createdAt: today, favorite: false, goalId }; actions.setMemories([record, ...actions.memories]); sync("memories", record); }
    if (type === "person") { const record = { id: uid(), name: name.trim(), relationship, phone: "", birthday: "", pinned: false, lastContact: today, contactFrequencyDays: 30, importantDates: [], giftIdeas: [], notes: "" }; actions.setPeople([record, ...actions.people]); sync("people", record); }
    try { if (syncJobs.length) await Promise.all(syncJobs); } catch { setError("Saved locally, but cloud sync failed. We will retry automatically."); }
    const nextCategories = [category, ...recentCategories.filter(value => value !== category)].slice(0, 5);
    setRecentCategories(nextCategories);
    localStorage.setItem(RECENT_CATEGORIES_KEY, JSON.stringify(nextCategories));
    if (goalId) {
      const nextGoals = [goalId, ...recentGoalIds.filter(id => id !== goalId)].slice(0, 5);
      setRecentGoalIds(nextGoals);
      localStorage.setItem(RECENT_GOALS_KEY, JSON.stringify(nextGoals));
    }
    onSuccess?.(`${TYPES.find(option => option.id === type)?.label || "Item"} added successfully.`, "success");
    onClose();
  };

  const isMoney = type === "expense";
  const isMinutes = type === "learning";
  const isMood = type === "journal";
  const isDate = ["task", "goal", "memory"].includes(type);
  return (
    <Modal title="Quick Add" onClose={onClose}>
      <div className="space-y-3" onKeyDown={event => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") { event.preventDefault(); submit(); } }}>
        <div className="grid grid-cols-3 gap-1.5">
          {TYPES.map(option => <button key={option.id} type="button" onClick={() => { setType(option.id); setError(""); }} className="rounded-lg px-2 py-2 text-xs font-semibold" style={{ background: type === option.id ? T.brass + "22" : T.surface, color: type === option.id ? T.brass : T.muted, border: `1px solid ${type === option.id ? T.brass : T.line}` }}>{option.label}</button>)}
        </div>
        <div><Eyebrow>{type === "journal" ? "Entry" : type === "person" ? "Name" : "Title"}</Eyebrow><Input autoFocus value={name} onChange={event => { setName(event.target.value); setError(""); }} placeholder="Type something…" /></div>
        {isMoney && <div><Eyebrow>Amount</Eyebrow><Input type="number" min="0" value={amount} onChange={event => setAmount(event.target.value)} placeholder="250" /></div>}
        {type === "meal" && <div><Eyebrow>Calories</Eyebrow><Input type="number" min="0" value={amount} onChange={event => setAmount(event.target.value)} placeholder="500" /></div>}
        {isMinutes && <div><Eyebrow>Minutes</Eyebrow><Input type="number" min="1" value={minutes} onChange={event => setMinutes(event.target.value)} /></div>}
        {isMood && <div><Eyebrow>Mood</Eyebrow><Select value={mood} onChange={event => setMood(event.target.value)}><option value="1">1 - Low</option><option value="2">2</option><option value="3">3 - Neutral</option><option value="4">4</option><option value="5">5 - Great</option></Select></div>}
        {type === "expense" && <div><Eyebrow>Category</Eyebrow><Select value={category} onChange={event => setCategory(event.target.value)}>{recentCategories.map(value => <option key={value}>{value}</option>)}</Select></div>}
        {type === "person" && <div><Eyebrow>Relationship</Eyebrow><Input value={relationship} onChange={event => setRelationship(event.target.value)} placeholder="Friend, family, colleague" /></div>}
        {(type === "task" || type === "expense" || type === "habit" || type === "meal" || type === "learning" || type === "memory") && actions.goals?.length > 0 && <div><Eyebrow>Goal (optional)</Eyebrow><Select value={goalId} onChange={event => setGoalId(event.target.value)}><option value="">No linked goal</option>{recentGoalIds.map(id => actions.goals.find(goal => goal.id === id)).filter(Boolean).filter(goal => !goal.archived).map(goal => <option key={`recent-${goal.id}`} value={goal.id}>{goal.title}</option>)}{actions.goals.filter(goal => !goal.archived && !recentGoalIds.includes(goal.id)).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</Select></div>}
        {isDate && <div><Eyebrow>Date</Eyebrow><Input type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></div>}
        {error && <div className="text-xs" style={{ color: T.coral }}>{error}</div>}
        <PrimaryBtn onClick={submit} style={{ width: "100%", justifyContent: "center" }}>Save</PrimaryBtn>
      </div>
    </Modal>
  );
}
