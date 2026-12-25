import React, { useState, useEffect, useMemo } from "react";
import { T, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal } from "../../shared/ui/primitives";
import { Plus, X, Edit3, Archive, ArchiveRestore, Trash2, GripVertical, Flame, Circle, CheckCircle2, Bell } from "lucide-react";
import { getHabitStats } from "../dashboard/selectors";

export const HABIT_CATEGORIES = [
  { id: "health", label: "Health", color: T.coral },
  { id: "mind", label: "Mind", color: T.violet },
  { id: "productivity", label: "Productivity", color: T.brass },
  { id: "social", label: "Social", color: T.sky },
  { id: "other", label: "Other", color: T.muted },
];

const uid = () => Math.random().toString(36).slice(2, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtTime12 = (t) => {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ap}`;
};

function daysAgoArr(n) {
  const arr = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    arr.push(d.toISOString().slice(0, 10));
  }
  return arr;
}

function HabitEditForm({ habit, onSave, goals = [] }) {
  const [name, setName] = useState(habit.name);
  const [icon, setIcon] = useState(habit.icon);
  const [category, setCategory] = useState(habit.category || "other");
  const [impactWeight, setImpactWeight] = useState(habit.impactWeight || 3);
  const [reminderTime, setReminderTime] = useState(habit.reminderTime || "");
  const [color, setColor] = useState(habit.color);
    const [goalId, setGoalId] = useState(habit.goalId || "");
  const colorOptions = [T.brass, T.teal, T.coral, T.violet, T.sky, T.gold];

  const save = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), icon, category, impactWeight, reminderTime, color, goalId });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <div><Eyebrow>Icon</Eyebrow><Input value={icon} onChange={e => setIcon(e.target.value)} maxLength={2} /></div>
        <div className="col-span-2"><Eyebrow>Name</Eyebrow><Input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && save()} /></div>
      </div>
      <div><Eyebrow>Category</Eyebrow><Select value={category} onChange={e => setCategory(e.target.value)}>{HABIT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></div>
      <div><Eyebrow>Color</Eyebrow><div className="flex gap-2">{colorOptions.map(c => <button key={c} onClick={() => setColor(c)} className="w-7 h-7 rounded-full" style={{ background: c, border: color === c ? `2px solid ${T.text}` : "2px solid transparent" }} />)}</div></div>
      <div><Eyebrow>Impact</Eyebrow><div className="flex gap-1.5">{[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => setImpactWeight(n)} className="flex-1 py-1.5 rounded-lg text-xs font-semibold" style={{ background: impactWeight === n ? T.brass + "33" : T.surface2, border: `1px solid ${impactWeight === n ? T.brass : T.line}`, color: impactWeight === n ? T.brass : T.muted }}>{n}</button>)}</div></div>
      <div><Eyebrow>Reminder</Eyebrow><Input type="time" value={reminderTime} onChange={e => setReminderTime(e.target.value)} /></div>
      {goals.length > 0 && <div><Eyebrow>Goal (optional)</Eyebrow><Select value={goalId} onChange={e => setGoalId(e.target.value)}><option value="">No linked goal</option>{goals.filter(goal => !goal.archived).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</Select></div>}
      <PrimaryBtn onClick={save} style={{ width: "100%", justifyContent: "center" }}>Save changes</PrimaryBtn>
    </div>
  );
}

function HabitHeatmap({ completions, color }) {
  const days = daysAgoArr(70);
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return (
    <div className="flex gap-1">
      {weeks.map((wk, wi) => <div key={wi} className="flex flex-col gap-1">{wk.map(d => <div key={d} title={d} style={{ width: 10, height: 10, borderRadius: 2, background: completions[d] ? color : T.surface2 }} />)}</div>)}
    </div>
  );
}

function HabitDetailDrawer({ habit, onClose, streak, completionPct }) {
  const cat = HABIT_CATEGORIES.find(c => c.id === (habit.category || "other"));
  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(6,8,11,0.6)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-sm overflow-y-auto" style={{ background: T.surface2, borderLeft: `1px solid ${T.line}` }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${T.line}` }}>
          <div className="flex items-center gap-2"><span style={{ fontSize: 22 }}>{habit.icon}</span><div style={{ fontFamily: "Fraunces, serif", fontSize: 18, color: T.text }}>{habit.name}</div></div>
          <IconBtn title="Close" onClick={onClose}><X size={18} /></IconBtn>
        </div>
        <div className="p-5 space-y-4">
          {cat && <span className="text-xs px-2 py-1 rounded-full" style={{ background: cat.color + "22", color: cat.color }}>{cat.label}</span>}
          <div className="grid grid-cols-3 gap-3">
            <Panel style={{ padding: 12 }}><div className="text-xs" style={{ color: T.muted }}>Streak</div><div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 18, color: T.brass }}>{streak}</div></Panel>
            <Panel style={{ padding: 12 }}><div className="text-xs" style={{ color: T.muted }}>30-day</div><div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 18, color: T.text }}>{completionPct}%</div></Panel>
            <Panel style={{ padding: 12 }}><div className="text-xs" style={{ color: T.muted }}>Impact</div><div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 18, color: T.violet }}>{habit.impactWeight || 3}/5</div></Panel>
          </div>
          <div><Eyebrow>Last 10 weeks</Eyebrow><HabitHeatmap completions={habit.completions} color={habit.color} /></div>
          {habit.reminderTime && <div className="flex items-center gap-2 text-sm" style={{ color: T.muted }}><Bell size={14} /> Reminder set for {fmtTime12(habit.reminderTime)}</div>}
        </div>
      </div>
    </div>
  );
}

export function HabitsModule({ habits, setHabits, goals = [], onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("✨");
  const [category, setCategory] = useState("health");
  const [impactWeight, setImpactWeight] = useState(3);
  const [reminderTime, setReminderTime] = useState("");
  const [goalId, setGoalId] = useState("");
  const [filter, setFilter] = useState("all");
  const [detailId, setDetailId] = useState(null);
  const [editId, setEditId] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [celebrateId, setCelebrateId] = useState(null);

  const week = daysAgoArr(7);
  const today = todayStr();
  const habitStats = getHabitStats(habits, today, week);
  const palette = [T.brass, T.teal, T.coral, T.violet, T.sky, T.gold];

  const active = habits.filter(h => !h.archived);
  const archived = habits.filter(h => h.archived);

  const visible = useMemo(() => {
    let list = filter === "archived" ? archived : active;
    if (filter !== "all" && filter !== "archived") {
      if (filter === "due") list = list.filter(h => !h.completions[today]);
      else list = list.filter(h => (h.category || "other") === filter);
    }
    return list;
  }, [active, archived, filter, today]);

  useEffect(() => {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") Notification.requestPermission();
  }, []);

  useEffect(() => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const timers = [];
    active.forEach(h => {
      if (!h.reminderTime || h.completions[today]) return;
      const [hh, mm] = h.reminderTime.split(":").map(Number);
      const target = new Date();
      target.setHours(hh, mm, 0, 0);
      const delay = target - new Date();
      if (delay > 0) {
        timers.push(setTimeout(() => {
          new Notification("Habit reminder", { body: `Time for: ${h.name}` });
        }, delay));
      }
    });
    return () => timers.forEach(clearTimeout);
  }, [active, today]);

  const addHabit = () => {
    if (!name.trim()) return;
    setHabits([...habits, {
      id: uid(), name: name.trim(), icon, color: palette[active.length % palette.length],
      category, impactWeight, reminderTime, archived: false, completions: {}, goalId,
    }]);
    setName(""); setIcon("✨"); setCategory("health"); setImpactWeight(3); setReminderTime(""); setGoalId(""); setShowAdd(false);
  };

  const toggle = (id, date) => {
    setHabits(habits.map(h => {
      if (h.id !== id) return h;
      const c = { ...h.completions };
      const wasDone = !!c[date];
      if (wasDone) delete c[date]; else c[date] = true;
      if (!wasDone && date === today) {
        setCelebrateId(id);
        setTimeout(() => setCelebrateId(cur => cur === id ? null : cur), 600);
      }
      return { ...h, completions: c };
    }));
  };

  const streak = (h) => {
    let s = 0;
    let d = new Date();
    while (true) {
      const ds = d.toISOString().slice(0, 10);
      if (h.completions[ds]) { s++; d.setDate(d.getDate() - 1); } else break;
    }
    return s;
  };

  const completionPct = (h) => {
    const days = daysAgoArr(30);
    const done = days.filter(d => h.completions[d]).length;
    return Math.round((done / days.length) * 100);
  };

  const removeHabit = (id) => {
    const habit = habits.find(item => item.id === id);
    if (!habit || (typeof window !== "undefined" && !window.confirm(`Delete "${habit.name}"? This removes its completion history.`))) return;
    setHabits(habits.filter(h => h.id !== id));
    onDelete?.(habit);
    if (detailId === id) setDetailId(null);
  };
  const toggleArchive = (id) => setHabits(habits.map(h => h.id === id ? { ...h, archived: !h.archived } : h));
  const updateHabit = (id, updates) => setHabits(habits.map(h => h.id === id ? { ...h, ...updates } : h));

  const onDragStart = (id) => setDragId(id);
  const onDropOn = (targetId) => {
    if (!dragId || dragId === targetId) return;
    const list = [...habits];
    const fromIdx = list.findIndex(h => h.id === dragId);
    const toIdx = list.findIndex(h => h.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    setHabits(list);
    setDragId(null);
  };

  const todayDoneCount = habitStats.completed;
  const todayPct = habitStats.completionRate || 0;

  const perfectStreak = (() => {
    if (active.length === 0) return 0;
    let s = 0; let d = new Date();
    while (true) {
      const ds = d.toISOString().slice(0, 10);
      const allDone = active.every(h => h.completions[ds]);
      if (allDone) { s++; d.setDate(d.getDate() - 1); } else break;
    }
    return s;
  })();

  const impactScore = active.length
    ? Math.round(
        active.reduce((sum, h) => sum + (h.completions[today] ? (h.impactWeight || 3) : 0), 0) /
        active.reduce((sum, h) => sum + (h.impactWeight || 3), 0) * 100
      )
    : 0;

  const detailHabit = habits.find(h => h.id === detailId);
  const editHabit = habits.find(h => h.id === editId);

  return (
    <div className="space-y-4">
      <style>{`@keyframes habitPop { 0% { transform: scale(1); } 40% { transform: scale(1.35); } 100% { transform: scale(1); } }.habit-pop { animation: habitPop 0.45s cubic-bezier(.34,1.56,.64,1); }`}</style>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><Eyebrow color={T.brass}>Daily Discipline</Eyebrow><h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Habits</h2></div>
        <PrimaryBtn onClick={() => setShowAdd(true)}><Plus size={16} /> New habit</PrimaryBtn>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Panel style={{ padding: 16 }}><Eyebrow>Today</Eyebrow><div className="flex items-center gap-3"><div style={{ width: 56, height: 56, borderRadius: "50%", background: T.surface2, display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 20, color: T.text }}>{todayPct}%</div></div><div><div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 20, color: T.text }}>{todayPct}%</div><div style={{ color: T.muted, fontSize: 11.5 }}>{todayDoneCount}/{active.length} done</div></div></div></Panel>
        <Panel style={{ padding: 16 }}><Eyebrow>Perfect streak</Eyebrow><div className="flex items-center gap-1.5" style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 24, color: T.brass }}><Flame size={20} /> {perfectStreak}</div><div style={{ color: T.muted, fontSize: 11.5 }}>days all habits done</div></Panel>
        <Panel style={{ padding: 16 }}><Eyebrow>Active habits</Eyebrow><div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 24, color: T.text }}>{active.length}</div><div style={{ color: T.muted, fontSize: 11.5 }}>{archived.length} archived</div></Panel>
        <Panel style={{ padding: 16 }}><Eyebrow color={T.violet}>Impact score</Eyebrow><div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 24, color: T.violet }}>{impactScore}</div><div style={{ color: T.muted, fontSize: 11.5 }}>weighted by importance</div></Panel>
      </div>

      <div className="flex flex-wrap gap-2">
        {[{ id: "all", label: "All" }, { id: "due", label: "Due today" }, ...HABIT_CATEGORIES, { id: "archived", label: "Archived" }].map(f => {
          const isActive = filter === f.id;
          const color = f.color || T.muted;
          return (
            <button key={f.id} onClick={() => setFilter(f.id)} className="px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: isActive ? color + "22" : T.surface2, color: isActive ? color : T.muted, border: `1px solid ${isActive ? color : T.line}` }}>
              {f.label}
            </button>
          );
        })}
      </div>

      <Panel style={{ padding: 0, overflowX: "auto" }}>
        <table className="w-full text-sm" style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${T.line}` }}>
              <th className="text-left py-3 px-4" style={{ color: T.muted, fontWeight: 500 }}>Habit</th>
              {week.map(d => {
                const isToday = d === today;
                return (
                  <th key={d} className="px-2 py-3 text-center" style={{ color: isToday ? T.brass : T.muted, fontSize: 11, background: isToday ? T.brass + "14" : "transparent" }}>
                    {new Date(d).toLocaleDateString(undefined, { weekday: "narrow" })}
                  </th>
                );
              })}
              <th className="px-4 py-3 text-center" style={{ color: T.muted }}>Streak</th>
              <th className="px-4 py-3 text-center" style={{ color: T.muted }}>30d</th>
              <th className="w-16"></th>
            </tr>
          </thead>
          <tbody>
            {visible.map(h => {
              const cat = HABIT_CATEGORIES.find(c => c.id === (h.category || "other"));
              return (
                <tr key={h.id} draggable onDragStart={() => onDragStart(h.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => onDropOn(h.id)} style={{ borderBottom: `1px solid ${T.line}`, opacity: dragId === h.id ? 0.4 : 1 }}>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <GripVertical size={14} color={T.muted} style={{ cursor: "grab" }} />
                      <span>{h.icon}</span>
                      <button onClick={() => setDetailId(h.id)} className="text-left">
                        <span style={{ color: T.text }}>{h.name}</span>
                        {cat && <span className="ml-2 text-xs px-1.5 py-0.5 rounded-full" style={{ background: cat.color + "22", color: cat.color }}>{cat.label}</span>}
                        {h.reminderTime && <Bell size={11} color={T.muted} className="inline ml-1.5" style={{ verticalAlign: "middle" }} />}
                      </button>
                    </div>
                  </td>
                  {week.map(d => {
                    const done = !!h.completions[d];
                    const isToday = d === today;
                    return (
                      <td key={d} className="text-center px-2 py-3" style={{ background: isToday ? T.brass + "0d" : "transparent" }}>
                        <button aria-label={`${h.name} on ${d}`} onClick={() => toggle(h.id, d)} className={celebrateId === h.id && isToday ? "habit-pop" : ""}>
                          {done
                            ? <CheckCircle2 size={22} color={h.color} fill={h.color + "33"} />
                            : <Circle size={22} color={T.line} />}
                        </button>
                      </td>
                    );
                  })}
                  <td className="text-center px-4">
                    <span className="inline-flex items-center gap-1 font-semibold" style={{ color: T.brass, fontFamily: "JetBrains Mono, monospace" }}>
                      <Flame size={14} /> {streak(h)}
                    </span>
                  </td>
                  <td className="text-center px-4">
                    <span style={{ color: T.muted, fontFamily: "JetBrains Mono, monospace", fontSize: 12.5 }}>{completionPct(h)}%</span>
                  </td>
                  <td>
                    <div className="flex items-center gap-0.5 justify-end pr-2">
                      <IconBtn title="Edit habit" onClick={() => setEditId(h.id)}><Edit3 size={14} /></IconBtn>
                      <IconBtn title={h.archived ? "Unarchive" : "Archive"} onClick={() => toggleArchive(h.id)}>{h.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}</IconBtn>
                      <IconBtn title="Delete habit" danger onClick={() => removeHabit(h.id)}><Trash2 size={14} /></IconBtn>
                    </div>
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && <tr><td colSpan={11} className="text-center py-10" style={{ color: T.muted }}>Nothing here for this filter.</td></tr>}
          </tbody>
        </table>
      </Panel>

      {showAdd && (
        <Modal title="New habit" onClose={() => setShowAdd(false)}>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div><Eyebrow>Icon</Eyebrow><Input value={icon} onChange={e => setIcon(e.target.value)} maxLength={2} /></div>
              <div className="col-span-2"><Eyebrow>Name</Eyebrow><Input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Meditate 10 min" onKeyDown={e => e.key === "Enter" && addHabit()} /></div>
            </div>
            <div><Eyebrow>Category</Eyebrow><Select value={category} onChange={e => setCategory(e.target.value)}>{HABIT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></div>
            {goals.length > 0 && <div><Eyebrow>Goal (optional)</Eyebrow><Select value={goalId} onChange={e => setGoalId(e.target.value)}><option value="">No linked goal</option>{goals.filter(goal => !goal.archived).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</Select></div>}
            <div><Eyebrow>Impact (how much this habit moves the needle)</Eyebrow><div className="flex gap-1.5">{[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => setImpactWeight(n)} className="flex-1 py-1.5 rounded-lg text-xs font-semibold" style={{ background: impactWeight === n ? T.brass + "33" : T.surface2, border: `1px solid ${impactWeight === n ? T.brass : T.line}`, color: impactWeight === n ? T.brass : T.muted }}>{n}</button>)}</div></div>
            <div><Eyebrow>Reminder (optional)</Eyebrow><Input type="time" value={reminderTime} onChange={e => setReminderTime(e.target.value)} /></div>
            <PrimaryBtn onClick={addHabit} style={{ width: "100%", justifyContent: "center" }}>Add habit</PrimaryBtn>
          </div>
        </Modal>
      )}

      {editHabit && <Modal title="Edit habit" onClose={() => setEditId(null)}><HabitEditForm habit={editHabit} goals={goals} onSave={(updates) => { updateHabit(editHabit.id, updates); setEditId(null); }} /></Modal>}
      {detailHabit && <HabitDetailDrawer habit={detailHabit} onClose={() => setDetailId(null)} streak={streak(detailHabit)} completionPct={completionPct(detailHabit)} />}
    </div>
  );
}



