import React, { useState, useMemo } from "react";
import { T, GRAD, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal } from "../../shared/ui/primitives";
import { Plus, Trash2, Edit3, Archive, ArchiveRestore, Star, GripVertical } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { getGoalStats } from "../dashboard/selectors";

const uid = () => Math.random().toString(36).slice(2, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });

const GOAL_PRIORITY = {
  High: { color: T.coral },
  Medium: { color: T.gold },
  Low: { color: T.muted },
};

function logGoalProgress(goal, newProgress) {
  const today = todayStr();
  const history = (goal.progressHistory || []).filter(h => h.date !== today);
  return {
    ...goal,
    progress: newProgress,
    progressHistory: [...history, { date: today, progress: newProgress }].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

function goalCountdown(targetDate) {
  if (!targetDate) return null;
  const days = Math.ceil((new Date(targetDate + "T00:00:00") - new Date(todayStr() + "T00:00:00")) / 86400000);
  if (days < 0) return { text: `Overdue by ${Math.abs(days)}d`, color: T.coral };
  if (days === 0) return { text: "Due today", color: T.coral };
  return { text: `${days} days left`, color: days <= 7 ? T.gold : T.muted };
}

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

export function GoalsModule({ goals, setGoals, habits = [], tasks = [], learningItems = [], tx = [], calorieLog = [], macroLog = [], onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Personal");
  const [priority, setPriority] = useState("Medium");
  const [targetDate, setTargetDate] = useState("");
  const [filter, setFilter] = useState("active");
  const [dragId, setDragId] = useState(null);

  const togglePin = (id) => setGoals(goals.map(g => g.id === id ? { ...g, pinned: !g.pinned } : g));

  const reorderGoals = (targetId) => {
    if (!dragId || dragId === targetId) return;
    const list = [...goals];
    const from = list.findIndex(g => g.id === dragId);
    const to = list.findIndex(g => g.id === targetId);
    if (from === -1 || to === -1) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    setGoals(list);
    setDragId(null);
  };

  const addGoal = () => {
    if (!title.trim()) return;
    const nextGoal = {
      id: editingGoalId || uid(), title: title.trim(), category, priority, targetDate, progress: editingGoalId ? (goals.find(goal => goal.id === editingGoalId)?.progress || 0) : 0,
      milestones: [], archived: false, pinned: false, linkedHabitIds: [], linkedTaskIds: [],
      notes: "", links: [], progressHistory: [{ date: todayStr(), progress: 0 }],
    };
    setGoals(editingGoalId ? goals.map(goal => goal.id === editingGoalId ? { ...goal, title: nextGoal.title, category: nextGoal.category, priority: nextGoal.priority, targetDate: nextGoal.targetDate } : goal) : [...goals, nextGoal]);
    setTitle(""); setTargetDate(""); setPriority("Medium"); setEditingGoalId(null); setShowAdd(false);
  };

  const editGoal = goal => { setEditingGoalId(goal.id); setTitle(goal.title); setCategory(goal.category || "Personal"); setPriority(goal.priority || "Medium"); setTargetDate(goal.targetDate || ""); setShowAdd(true); };

  const removeGoal = (id) => {
    const goal = goals.find(item => item.id === id);
    if (!goal || (typeof window !== "undefined" && !window.confirm(`Delete "${goal.title}"?`))) return;
    setGoals(goals.filter(g => g.id !== id));
    onDelete?.(goal);
  };
  const updateGoal = (id, updates) => setGoals(goals.map(g => g.id === id ? { ...g, ...updates } : g));
  const toggleArchive = (id) => setGoals(goals.map(g => g.id === id ? { ...g, archived: !g.archived } : g));

  const toggleMilestone = (gid, mid) => {
    setGoals(goals.map(g => {
      if (g.id !== gid) return g;
      const milestones = g.milestones.map(m => m.id === mid ? { ...m, done: !m.done } : m);
      const doneCount = milestones.filter(m => m.done).length;
      const progress = milestones.length ? Math.round((doneCount / milestones.length) * 100) : g.progress;
      return logGoalProgress({ ...g, milestones }, progress);
    }));
  };

  const addMilestone = (gid, text) => {
    if (!text.trim()) return;
    setGoals(goals.map(g => g.id === gid ? { ...g, milestones: [...g.milestones, { id: uid(), text: text.trim(), done: false }] } : g));
  };

  const catColor = { Health: T.coral, Finance: T.teal, Career: T.brass, Personal: T.violet };
  const goalStats = getGoalStats(goals);
  const visibleGoals = goals
    .filter(g => {
      if (filter === "active") return !g.archived;
      if (filter === "archived") return !!g.archived;
      return true;
    })
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><Eyebrow color={T.violet}>Long-range Trajectory</Eyebrow><h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Goals</h2></div>
        <PrimaryBtn color={T.violet} onClick={() => setShowAdd(true)}><Plus size={16} /> New goal</PrimaryBtn>
      </div>

      <div className="flex gap-2">
        {[{ id: "active", label: "Active" }, { id: "archived", label: "Archived" }, { id: "all", label: "All" }].map(f => (
          <button key={f.id} onClick={() => setFilter(f.id)} className="px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: filter === f.id ? T.violet + "22" : T.surface2, color: filter === f.id ? T.violet : T.muted, border: `1px solid ${filter === f.id ? T.violet : T.line}` }}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="text-xs" style={{ color: T.muted }}>
        {goalStats.total} active {goalStats.averageProgress == null ? "" : `· ${goalStats.averageProgress}% average progress`}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {visibleGoals.map(g => {
          const color = catColor[g.category] || T.violet;
          const prColor = (GOAL_PRIORITY[g.priority] || GOAL_PRIORITY.Medium).color;
          const countdown = goalCountdown(g.targetDate);
          const grad = GRAD[color] || [color, color];
          const linkedHabits = habits.filter(habit => habit.goalId === g.id);
          const linkedTasks = tasks.filter(task => task.goalId === g.id);
          const linkedLearning = learningItems.filter(item => item.goalId === g.id);
          const linkedTransactions = tx.filter(transaction => transaction.goalId === g.id);
          const linkedMeals = [...calorieLog, ...macroLog].filter(entry => entry.goalId === g.id).filter((entry, index, entries) => entries.findIndex(candidate => candidate.id === entry.id) === index);

          return (
            <Panel key={g.id} style={{ padding: 18, opacity: dragId === g.id ? 0.4 : g.archived ? 0.6 : 1 }} draggable onDragStart={() => setDragId(g.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => reorderGoals(g.id)}>
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-2">
                  <GripVertical size={15} color={T.muted} style={{ cursor: "grab", marginTop: 3, flexShrink: 0 }} />
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold uppercase tracking-widest" style={{ color }}>{g.category}</span>
                      <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: prColor }}>
                        <span style={{ width: 6, height: 6, borderRadius: 999, background: prColor }} /> {g.priority || "Medium"}
                      </span>
                    </div>
                    <div style={{ fontFamily: "Fraunces, serif", fontSize: 18, color: T.text }}>{g.title}</div>
                    {countdown && (
                      <span className="flex items-center gap-1 text-xs mt-1" style={{ color: countdown.color }}>
                        ⏱️ {countdown.text}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  <IconBtn title={g.pinned ? "Unpin" : "Pin"} onClick={() => togglePin(g.id)}>
                    <Star size={15} color={g.pinned ? T.gold : T.muted} fill={g.pinned ? T.gold : "none"} />
                  </IconBtn>
                  <IconBtn title={g.archived ? "Unarchive" : "Archive"} onClick={() => toggleArchive(g.id)}>
                    {g.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                  </IconBtn>
                  <IconBtn title="Edit goal" onClick={() => editGoal(g)}><Edit3 size={15} /></IconBtn>
                  <IconBtn title="Delete" danger onClick={() => removeGoal(g.id)}><Trash2 size={15} /></IconBtn>
                </div>
              </div>

              <div className="mt-3">
                <div className="h-2 rounded-full overflow-hidden" style={{ background: T.surface2 }}>
                  <div style={{ width: `${g.progress}%`, height: "100%", background: `linear-gradient(90deg, ${grad[0]}, ${grad[1]})`, transition: "width .4s" }} />
                </div>
                <div className="text-right text-xs mt-1 font-mono" style={{ color: T.muted }}>{g.progress}%</div>
              </div>

              <div className="mt-2">
                <GoalTrendChart history={g.progressHistory} color={color} />
              </div>

              {(linkedHabits.length > 0 || linkedTasks.length > 0 || linkedLearning.length > 0 || linkedTransactions.length > 0 || linkedMeals.length > 0) && <div className="mt-3 rounded-lg px-3 py-2 text-xs" style={{ background: T.surface, border: `1px solid ${T.line}`, color: T.muted }}>
                <div className="font-semibold" style={{ color: T.text }}>Linked activity</div>
                {linkedHabits.length > 0 && <div>{linkedHabits.filter(habit => habit.completions?.[todayStr()]).length}/{linkedHabits.length} habits complete today</div>}
                {linkedTasks.length > 0 && <div>{linkedTasks.filter(task => task.done).length}/{linkedTasks.length} linked tasks complete</div>}
                {linkedLearning.length > 0 && <div>{linkedLearning.filter(item => item.status === "completed" || Number(item.progress) >= 100).length}/{linkedLearning.length} learning resources complete</div>}
                {linkedTransactions.length > 0 && <div>{linkedTransactions.length} finance transaction{linkedTransactions.length === 1 ? "" : "s"} linked</div>}
                {linkedMeals.length > 0 && <div>{linkedMeals.length} nutrition entr{linkedMeals.length === 1 ? "y" : "ies"} linked</div>}
              </div>}

              {g.progress >= 100 && !g.archived && (
                <button onClick={() => toggleArchive(g.id)} className="mt-2 text-xs font-semibold flex items-center gap-1" style={{ color: T.teal }}>
                  ✓ Complete — archive this goal
                </button>
              )}

              <div className="mt-3 space-y-1.5">
                {g.milestones.map(m => (
                  <button key={m.id} onClick={() => toggleMilestone(g.id, m.id)} className="flex items-center gap-2 text-sm w-full text-left">
                    <input type="checkbox" checked={m.done} readOnly style={{ marginRight: 4 }} />
                    <span style={{ color: m.done ? T.muted : T.text, textDecoration: m.done ? "line-through" : "none" }}>{m.text}</span>
                  </button>
                ))}
              </div>
            </Panel>
          );
        })}
        {visibleGoals.length === 0 && (
          <div className="col-span-2 text-center py-10" style={{ color: T.muted }}>
            {filter === "archived" ? "No archived goals." : "No goals yet — set your first trajectory."}
          </div>
        )}
      </div>

      {showAdd && (
        <Modal title={editingGoalId ? "Edit goal" : "New goal"} onClose={() => { setShowAdd(false); setEditingGoalId(null); }}>
          <div className="space-y-3">
            <div><Eyebrow>Title</Eyebrow><Input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Launch my side project" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Eyebrow>Category</Eyebrow><Select value={category} onChange={e => setCategory(e.target.value)}>{["Personal", "Health", "Finance", "Career"].map(c => <option key={c}>{c}</option>)}</Select></div>
              <div><Eyebrow>Priority</Eyebrow><Select value={priority} onChange={e => setPriority(e.target.value)}>{["High", "Medium", "Low"].map(p => <option key={p}>{p}</option>)}</Select></div>
            </div>
            <div><Eyebrow>Target date</Eyebrow><Input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} /></div>
            <PrimaryBtn color={T.violet} onClick={addGoal} style={{ width: "100%", justifyContent: "center" }}>{editingGoalId ? "Update goal" : "Add goal"}</PrimaryBtn>
          </div>
        </Modal>
      )}
    </div>
  );
}



