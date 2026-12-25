import React, { useState, useMemo } from "react";
import { T, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal } from "../../shared/ui/primitives";
import { Plus, Trash2, ListChecks, Timer, RotateCcw, Pause, Play, X, Edit3, Tag } from "lucide-react";
import { getTaskStats } from "../dashboard/selectors";

export const QUADRANTS = [
  { id: "urgent-important", label: "Do first", sub: "Urgent & important", color: T.coral },
  { id: "not_urgent-important", label: "Schedule", sub: "Important, not urgent", color: T.sky },
  { id: "urgent-not_important", label: "Delegate", sub: "Urgent, not important", color: T.brass },
  { id: "not_urgent-not_important", label: "Eliminate", sub: "Neither urgent nor important", color: T.muted },
];

export const PRIORITY_MAP = {
  "urgent-important": { label: "High", color: T.coral },
  "not_urgent-important": { label: "Medium", color: T.gold },
  "urgent-not_important": { label: "Medium", color: T.gold },
  "not_urgent-not_important": { label: "Low", color: T.muted },
};

export const QUICK_PRIORITY_TO_QUADRANT = { High: "urgent-important", Medium: "not_urgent-important", Low: "not_urgent-not_important" };
export const RECURRENCE_DAYS = { daily: 1, weekly: 7 };
export const RECURRENCE_LABEL = { none: "One-time", daily: "Daily", weekly: "Weekly" };

const uid = () => Math.random().toString(36).slice(2, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);

function shiftDateStr(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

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

function PomodoroModal({ task, onClose }) {
  const FOCUS_LEN = 25 * 60;
  const BREAK_LEN = 5 * 60;
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_LEN);
  const [running, setRunning] = useState(true);
  const [mode, setMode] = useState("focus");

  React.useEffect(() => {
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
        <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 32, color: T.text }}>{mm}:{ss}</div>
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

export function TasksModule({ tasks, setTasks, goals = [], setGoals, onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [text, setText] = useState("");
  const [quadrant, setQuadrant] = useState("urgent-important");
  const [goalId, setGoalId] = useState("");
  const [updateGoalProgress, setUpdateGoalProgress] = useState(false);
  const [focusTask, setFocusTask] = useState(null);

  const addTaskFull = () => {
    if (!text.trim()) return;
    setTasks([{
      id: uid(), text: text.trim(), quadrant, done: false, dueDate: "", recurrence: "none", goalId, updateGoalProgress, tags: [], subtasks: [], notes: "", links: [],
    }, ...tasks]);
    setText(""); setGoalId(""); setUpdateGoalProgress(false); setShowAdd(false);
  };

  const toggleTask = (task) => {
    const done = !task.done;
    setTasks(tasks.map(item => item.id === task.id ? { ...item, done } : item));
    if (task.goalId && task.updateGoalProgress && setGoals) {
      const progressDelta = done ? 5 : -5;
      setGoals(goals.map(goal => goal.id === task.goalId ? { ...goal, progress: Math.max(0, Math.min(100, (Number(goal.progress) || 0) + progressDelta)), progressHistory: [...(goal.progressHistory || []).filter(entry => entry.date !== todayStr()), { date: todayStr(), progress: Math.max(0, Math.min(100, (Number(goal.progress) || 0) + progressDelta)) }] } : goal));
    }
  };

  const taskStats = getTaskStats(tasks, new Date().toISOString().slice(0, 10));
  const pendingCount = taskStats.remaining;

  const groupedByQuadrant = useMemo(() => {
    const groups = {};
    QUADRANTS.forEach(q => { groups[q.id] = tasks.filter(t => t.quadrant === q.id); });
    return groups;
  }, [tasks]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><Eyebrow color={T.sky}>Decision Matrix</Eyebrow><h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Tasks</h2></div>
        <PrimaryBtn color={T.sky} onClick={() => setShowAdd(true)}><Plus size={16} /> Add task</PrimaryBtn>
      </div>

      <div style={{ fontSize: 13, color: T.muted }}>{pendingCount} pending · {tasks.length - pendingCount} done</div>

      <div className="grid md:grid-cols-2 gap-4">
        {QUADRANTS.map(q => (
          <Panel key={q.id} style={{ padding: 18 }}>
            <div className="mb-3">
              <Eyebrow style={{color: q.color}}>{q.label}</Eyebrow>
              <div style={{ fontSize: 12, color: T.muted }}>{q.sub}</div>
            </div>
            <div className="space-y-2">
              {groupedByQuadrant[q.id].map(t => (
                <div key={t.id} className="flex items-center gap-2 p-2 rounded" style={{ background: T.surface }}>
                  <input type="checkbox" checked={t.done} onChange={() => toggleTask(t)} />
                  <span style={{ flex: 1, color: t.done ? T.muted : T.text, textDecoration: t.done ? "line-through" : "none", fontSize: 13 }}>{t.text}</span>
                  <IconBtn title="Start focus" onClick={() => setFocusTask(t)}><Timer size={14} /></IconBtn>
                  <IconBtn title="Delete" danger onClick={() => {
                    if (typeof window !== "undefined" && !window.confirm(`Delete "${t.text}"?`)) return;
                    setTasks(tasks.filter(tk => tk.id !== t.id));
                    onDelete?.(t);
                  }}><Trash2 size={14} /></IconBtn>
                </div>
              ))}
            </div>
          </Panel>
        ))}
      </div>

      {showAdd && (
        <Modal title="Add task" onClose={() => setShowAdd(false)}>
          <div className="space-y-3">
            <div><Eyebrow>Description</Eyebrow><Input autoFocus value={text} onChange={e => setText(e.target.value)} placeholder="e.g. Call the dentist" onKeyDown={e => e.key === "Enter" && addTaskFull()} /></div>
            <div><Eyebrow>Quadrant</Eyebrow><Select value={quadrant} onChange={e => setQuadrant(e.target.value)}>{QUADRANTS.map(q => <option key={q.id} value={q.id}>{q.label}</option>)}</Select></div>
            {goals.length > 0 && <div><Eyebrow>Goal (optional)</Eyebrow><Select value={goalId} onChange={e => setGoalId(e.target.value)}><option value="">No linked goal</option>{goals.filter(goal => !goal.archived).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</Select></div>}
            {goalId && <label className="flex items-center gap-2 text-xs" style={{ color: T.muted }}><input type="checkbox" checked={updateGoalProgress} onChange={e => setUpdateGoalProgress(e.target.checked)} /> Completing this task updates the linked goal by 5%</label>}
            <PrimaryBtn color={T.sky} onClick={addTaskFull} style={{ width: "100%", justifyContent: "center" }}>Add task</PrimaryBtn>
          </div>
        </Modal>
      )}

      {focusTask && <PomodoroModal task={focusTask} onClose={() => setFocusTask(null)} />}
    </div>
  );
}



