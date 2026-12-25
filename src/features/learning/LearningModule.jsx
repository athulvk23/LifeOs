import React, { useState, useEffect, useMemo } from "react"; import { uid, todayStr, fmtDate, fmtMoney, fmtTime12, daysAgoArr, TRANSACTION_CATEGORIES, MEMORY_CATEGORIES, MOODS, PRESET_FOODS, LEARNING_CATEGORIES, goalCountdown, nowTimeStr } from "../../shared/appSupport"; import { normalizeNutritionEntry, normalizeLearningItem, normalizeTransaction } from "../../shared/models/lifeosData"; import { T, GRAD, gradId, glow, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal, Ring } from "../../shared/ui/primitives";
import * as Icons from "lucide-react"; const { Plus, X, Trash2, Edit3, Archive, ArchiveRestore, Star, GripVertical, Download, Upload, Settings2, RotateCcw, Cloud, CloudRain, CloudSnow, Sun, MapPin, Check, Search, Calendar, Cake, Gift, Phone, Users, Lock, AlertTriangle, Utensils, Coffee, Cookie, Droplet, Timer, Play, Pause, PlayCircle, Circle, CheckCircle2, BookOpen, GraduationCap, Flame, Target, Wallet, Dumbbell, Award, Link2, Tag, AlignLeft, ListChecks, Paperclip, SlidersHorizontal, Hourglass, Trophy, Ruler, Heart, Lightbulb, Percent, Bike, Car, Camera, Video, Plane, Send, Navigation, Route, Bell, BellRing, BellOff, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, Filter, Repeat, Minus, MoreHorizontal } = Icons;
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, ReferenceLine } from "recharts";
const LEARNING_TYPES = [
  { id: "Course", label: "Course", icon: PlayCircle, color: T.sky },
  { id: "Book", label: "Book", icon: BookOpen, color: T.gold },
  { id: "Certification", label: "Certification", icon: GraduationCap, color: T.violet },
];
const learningTypeMeta = (id) => LEARNING_TYPES.find(t => t.id === id) || LEARNING_TYPES[0];

const LEARNING_STATUS = [
  { id: "not_started", label: "Not started", color: T.muted },
  { id: "in_progress", label: "In progress", color: T.sky },
  { id: "completed", label: "Completed", color: T.teal },
];
const learningStatusMeta = (id) => LEARNING_STATUS.find(s => s.id === id) || LEARNING_STATUS[0];

function computeStudyStreak(items) {
  const dates = new Set();
  items.forEach(it => (it.sessions || []).forEach(s => dates.add(s.date)));
  let streak = 0, d = new Date();
  while (true) {
    const ds = d.toISOString().slice(0, 10);
    if (dates.has(ds)) { streak++; d.setDate(d.getDate() - 1); } else break;
  }
  return streak;
}

function weeklyStudyMinutes(items) {
  const week = daysAgoArr(7);
  return week.map(d => {
    let minutes = 0;
    items.forEach(it => (it.sessions || []).forEach(s => {
      if (s.date === d) minutes += Number(s.minutes) || 0;
    }));
    return { date: fmtDate(d), minutes };
  });
}

function hoursLoggedFor(item) {
  return Math.round(((item.sessions || []).reduce((s, x) => s + (Number(x.minutes) || 0), 0) / 60) * 10) / 10;
}

function LearningStatsRow({ items }) {
  const completed = items.filter(i => i.status === "completed").length;
  const week = daysAgoArr(7);
  const weekMinutes = items.reduce((sum, it) => sum + (it.sessions || []).filter(s => week.includes(s.date)).reduce((s, x) => s + (Number(x.minutes) || 0), 0), 0);
  const streak = computeStudyStreak(items);

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Panel style={{ padding: 16 }}>
        <Eyebrow>Total items</Eyebrow>
        <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.text }}>{items.length}</div>
      </Panel>
      <Panel style={{ padding: 16 }}>
        <Eyebrow color={T.teal}>Completed</Eyebrow>
        <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.teal }}>{completed}</div>
      </Panel>
      <Panel style={{ padding: 16 }}>
        <Eyebrow color={T.sky}>This week</Eyebrow>
        <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.sky }}>{Math.round(weekMinutes / 60 * 10) / 10}h</div>
      </Panel>
      <Panel style={{ padding: 16 }}>
        <Eyebrow color={T.brass}>Study streak</Eyebrow>
        <div className="flex items-center gap-1.5" style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.brass }}>
          <Flame size={18} /> {streak}
        </div>
      </Panel>
    </div>
  );
}

function WeeklyStudyChart({ items }) {
  const data = useMemo(() => weeklyStudyMinutes(items), [items]);
  return (
    <Panel style={{ padding: 16 }}>
      <Eyebrow color={T.violet}>Weekly Study Time</Eyebrow>
      <div style={{ height: 140 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke={T.line} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" stroke={T.muted} fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke={T.muted} fontSize={10} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text }} formatter={(v) => [`${v} min`, "Studied"]} />
            <Bar dataKey="minutes" radius={[4, 4, 0, 0]} fill={T.violet} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

function LogSessionModal({ item, onClose, onLog }) {
  const [date, setDate] = useState(todayStr());
  const [minutes, setMinutes] = useState("");
  const [note, setNote] = useState("");

  const submit = () => {
    const m = parseInt(minutes, 10);
    if (!m) return;
    onLog({ id: uid(), date, minutes: m, note: note.trim() });
    onClose();
  };

  return (
    <Modal title={`Log study session — ${item.title}`} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Eyebrow>Date</Eyebrow>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <Eyebrow>Minutes</Eyebrow>
            <Input type="number" autoFocus value={minutes} onChange={e => setMinutes(e.target.value)} placeholder="e.g. 45" onKeyDown={e => e.key === "Enter" && submit()} />
          </div>
        </div>
        <div>
          <Eyebrow>Note (optional)</Eyebrow>
          <Input value={note} onChange={e => setNote(e.target.value)} placeholder="What did you cover?" />
        </div>
        <PrimaryBtn color={learningTypeMeta(item.type).color} onClick={submit} style={{ width: "100%", justifyContent: "center" }}>Log session</PrimaryBtn>
      </div>
    </Modal>
  );
}

function LearningItemCard({ item, onUpdate, onDelete, onLogSession }) {
  const [showLog, setShowLog] = useState(false);
  const [showSessions, setShowSessions] = useState(false);
  const typeMeta = learningTypeMeta(item.type);
  const TypeIcon = typeMeta.icon;
  const grad = GRAD[typeMeta.color] || [typeMeta.color, typeMeta.color];

  const hours = hoursLoggedFor(item);
  const autoProgress = item.totalHours > 0 ? Math.min(100, Math.round((hours / item.totalHours) * 100)) : null;
  const progress = autoProgress != null ? autoProgress : item.progress;
  const effectiveStatus = autoProgress != null
    ? autoProgress >= 100 ? "completed" : autoProgress > 0 ? "in_progress" : "not_started"
    : progress >= 100 ? "completed" : progress > 0 ? "in_progress" : "not_started";
  const statusMeta = learningStatusMeta(effectiveStatus);

  const expiry = item.type === "Certification" && item.expiryDate ? goalCountdown(item.expiryDate) : null;
  const target = item.targetDate ? goalCountdown(item.targetDate) : null;
  const sessions = (item.sessions || []).slice().sort((a, b) => b.date.localeCompare(a.date));

  const setStatus = (status) => {
    const updates = { status };
    if (status === "not_started") updates.progress = 0;
    if (status === "completed") updates.progress = 100;
    if (status === "completed" && !item.completedAt) updates.completedAt = todayStr();
    if (status === "in_progress" && !item.startedAt) updates.startedAt = todayStr();
    onUpdate(updates);
  };

  const setProgress = (value) => {
    const nextStatus = value >= 100 ? "completed" : value > 0 ? "in_progress" : "not_started";
    const updates = { progress: value, status: nextStatus };
    if (nextStatus === "completed" && !item.completedAt) updates.completedAt = todayStr();
    if (nextStatus === "in_progress" && !item.startedAt) updates.startedAt = todayStr();
    if (nextStatus !== "completed") updates.completedAt = null;
    onUpdate(updates);
  };

  return (
    <Panel style={{ padding: 18 }}>
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: typeMeta.color + "1f" }}>
            <TypeIcon size={17} color={typeMeta.color} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: typeMeta.color }}>{item.type}</span>
              <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full" style={{ background: statusMeta.color + "22", color: statusMeta.color }}>{statusMeta.label}</span>
            </div>
            <div style={{ fontFamily: "Fraunces, serif", fontSize: 17, color: T.text }}>{item.title}</div>
            {item.provider && <div style={{ color: T.muted, fontSize: 12 }}>{item.provider}</div>}
          </div>
        </div>
        <IconBtn title="Delete" danger onClick={onDelete}><Trash2 size={15} /></IconBtn>
      </div>

      <div className="flex items-center gap-3 mt-2 flex-wrap">
        {target && item.status !== "completed" && (
          <span className="flex items-center gap-1 text-xs" style={{ color: target.color }}><Hourglass size={11} /> {target.text}</span>
        )}
        {expiry && (
          <span className="flex items-center gap-1 text-xs" style={{ color: expiry.color }}><AlertTriangle size={11} /> Expires: {expiry.text}</span>
        )}
        {item.totalHours > 0 && (
          <span className="text-xs" style={{ color: T.muted }}>{hours}h / {item.totalHours}h logged</span>
        )}
      </div>

      <div className="mt-3">
        <div className="h-2 rounded-full overflow-hidden" style={{ background: T.surface2 }}>
          <div style={{ width: `${progress}%`, height: "100%", background: `linear-gradient(90deg, ${grad[0]}, ${grad[1]})`, transition: "width .4s" }} />
        </div>
        <div className="flex items-center justify-between mt-1">
          <div className="text-xs font-mono" style={{ color: T.muted }}>{progress}%</div>
          {autoProgress == null && (
            <input type="range" min="0" max="100" value={item.progress} onChange={e => setProgress(+e.target.value)} style={{ width: 120 }} />
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-3">
        {LEARNING_STATUS.map(s => (
          <button key={s.id} onClick={() => setStatus(s.id)}
            className="text-xs px-2 py-1 rounded-full font-semibold"
            style={{ background: effectiveStatus === s.id ? s.color + "22" : T.surface2, color: effectiveStatus === s.id ? s.color : T.muted, border: `1px solid ${effectiveStatus === s.id ? s.color : T.line}` }}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 mt-3">
        <PrimaryBtn color={typeMeta.color} onClick={() => setShowLog(true)} style={{ padding: "8px 14px", fontSize: 13 }}>
          <Plus size={14} /> Log session
        </PrimaryBtn>
        {sessions.length > 0 && (
          <button onClick={() => setShowSessions(s => !s)} className="text-xs font-semibold" style={{ color: T.muted }}>
            {showSessions ? "Hide" : "Show"} history ({sessions.length})
          </button>
        )}
      </div>

      {showSessions && (
        <div className="mt-3 pt-3 space-y-1.5" style={{ borderTop: `1px solid ${T.line}` }}>
          {sessions.slice(0, 8).map(s => (
            <div key={s.id} className="flex items-center justify-between text-xs">
              <span style={{ color: T.muted }}>{fmtDate(s.date)}</span>
              <span style={{ color: T.text, flex: 1, marginLeft: 10 }}>{s.note || "—"}</span>
              <span style={{ fontFamily: "JetBrains Mono, monospace", color: typeMeta.color }}>{s.minutes}m</span>
            </div>
          ))}
        </div>
      )}

      {showLog && (
        <LogSessionModal item={item} onClose={() => setShowLog(false)} onLog={(session) => onUpdate({ sessions: [...(item.sessions || []), session] })} />
      )}
    </Panel>
  );
}

export function LearningModule({ items, setItems, goals = [], onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState("");
  const [type, setType] = useState("Course");
  const [provider, setProvider] = useState("");
  const [category, setCategory] = useState("programming");
  const [targetDate, setTargetDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [totalHours, setTotalHours] = useState("");
  const [goalId, setGoalId] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const addItem = () => {
    if (!title.trim()) {
      setTitleError("Enter a title before adding this resource.");
      return;
    }
    setItems([normalizeLearningItem({
      id: uid(), title: title.trim(), type, provider: provider.trim(), category, status: "not_started",
      progress: 0, targetDate, expiryDate: type === "Certification" ? expiryDate : "",
      totalHours: parseFloat(totalHours) || 0, notes: "", links: [],
      sessions: [], createdAt: todayStr(), startedAt: null, completedAt: null, goalId,
    }), ...items]);
    setTitle(""); setTitleError(""); setProvider(""); setCategory("programming"); setTargetDate(""); setExpiryDate(""); setTotalHours(""); setGoalId(""); setShowAdd(false);
  };

  const updateItem = (id, updates) => setItems(items.map(i => i.id === id ? { ...i, ...updates } : i));
  const removeItem = (id) => {
    const item = items.find(resource => resource.id === id);
    if (!item || !window.confirm(`Delete "${item.title}"?`)) return;
    setItems(items.filter(i => i.id !== id));
    onDelete?.(item);
  };

  const inProgress = items.filter(i => i.status === "in_progress");
  const completed = items.filter(i => i.status === "completed");
  
  const visible = items.filter(i => {
    if (typeFilter !== "all" && i.type !== typeFilter) return false;
    if (statusFilter !== "all" && i.status !== statusFilter) return false;
    if (categoryFilter !== "all" && i.category !== categoryFilter) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Eyebrow color={T.violet}>Knowledge & Skills</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Learning Library</h2>
        </div>
        <PrimaryBtn color={T.violet} onClick={() => setShowAdd(true)}><Plus size={16} /> Add resource</PrimaryBtn>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Panel style={{ padding: 16 }}>
          <Eyebrow>Total resources</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.text }}>{items.length}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.sky}>Currently learning</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.sky }}>{inProgress.length}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.teal}>Completed</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.teal }}>{completed.length}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.brass}>Study streak</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.brass }}>{computeStudyStreak(items)} days</div>
        </Panel>
      </div>

      <LearningStatsRow items={items} />
      <WeeklyStudyChart items={items} />

      <div className="flex flex-wrap gap-2">
        <div className="flex gap-1.5">
          {[{ id: "all", label: "All types" }, ...LEARNING_TYPES].map(t => {
            const active = typeFilter === t.id;
            const color = t.color || T.violet;
            return (
              <button key={t.id} onClick={() => setTypeFilter(t.id)}
                className="text-xs px-2.5 py-1 rounded-full font-semibold"
                style={{ background: active ? color + "22" : T.surface2, color: active ? color : T.muted, border: `1px solid ${active ? color : T.line}` }}>
                {t.label}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5">
          {[{ id: "all", label: "All status" }, ...LEARNING_STATUS].map(s => {
            const active = statusFilter === s.id;
            const color = s.color || T.muted;
            return (
              <button key={s.id} onClick={() => setStatusFilter(s.id)}
                className="text-xs px-2.5 py-1 rounded-full font-semibold"
                style={{ background: active ? color + "22" : T.surface2, color: active ? color : T.muted, border: `1px solid ${active ? color : T.line}` }}>
                {s.label}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5">
          {[{ id: "all", label: "All categories" }, ...LEARNING_CATEGORIES].map(c => {
            const active = categoryFilter === c.id;
            return (
              <button key={c.id} onClick={() => setCategoryFilter(c.id)}
                className="text-xs px-2.5 py-1 rounded-full font-semibold"
                style={{ background: active ? T.violet + "22" : T.surface2, color: active ? T.violet : T.muted, border: `1px solid ${active ? T.violet : T.line}` }}>
                {c.emoji} {c.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {visible.map(item => (
          <LearningItemCard
            key={item.id} item={item}
            onUpdate={(updates) => updateItem(item.id, updates)}
            onDelete={() => removeItem(item.id)}
          />
        ))}
        {visible.length === 0 && (
          <div className="col-span-2 text-center py-10" style={{ color: T.muted }}>
            {items.length === 0 ? "Your learning library is empty. Add a course, book, video, or other resource to start tracking." : "Nothing matches these filters."}
          </div>
        )}
      </div>

      {showAdd && (
        <Modal title="Add learning resource" onClose={() => setShowAdd(false)}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Resource type</Eyebrow>
              <div className="grid grid-cols-3 gap-1.5">
                {LEARNING_TYPES.map(t => {
                  const Icon = t.icon;
                  const active = type === t.id;
                  return (
                    <button key={t.id} onClick={() => setType(t.id)}
                      className="flex flex-col items-center gap-1 py-2 rounded-lg text-xs font-medium"
                      style={{ background: active ? t.color + "22" : T.surface2, border: active ? `1px solid ${t.color}` : `1px solid ${T.line}`, color: active ? t.color : T.muted }}>
                      <Icon size={16} /> {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <Eyebrow>Title</Eyebrow>
              <Input autoFocus value={title} onChange={e => { setTitle(e.target.value); setTitleError(""); }} placeholder="e.g. Advanced React Patterns" aria-label="Learning resource title" onKeyDown={e => e.key === "Enter" && addItem()} />
              {titleError && <div className="mt-1 text-xs" style={{ color: T.coral }}>{titleError}</div>}
            </div>
            <div>
              <Eyebrow>Category</Eyebrow>
              <Select value={category} onChange={e => setCategory(e.target.value)}>
                {LEARNING_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
              </Select>
            </div>
            {goals.length > 0 && <div><Eyebrow>Goal (optional)</Eyebrow><Select value={goalId} onChange={e => setGoalId(e.target.value)}><option value="">No linked goal</option>{goals.filter(goal => !goal.archived).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</Select></div>}
            <div>
              <Eyebrow>{type === "Book" ? "Author" : type === "Certification" ? "Issuing body" : "Provider/Platform"}</Eyebrow>
              <Input value={provider} onChange={e => setProvider(e.target.value)} placeholder={type === "Book" ? "e.g. Robert C. Martin" : "e.g. Coursera, Udemy, YouTube"} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Eyebrow>Target date</Eyebrow>
                <Input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} />
              </div>
              <div>
                <Eyebrow>Est. hours</Eyebrow>
                <Input type="number" value={totalHours} onChange={e => setTotalHours(e.target.value)} placeholder="optional" />
              </div>
            </div>
            {type === "Certification" && (
              <div>
                <Eyebrow icon={AlertTriangle}>Expiry date</Eyebrow>
                <Input type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} />
              </div>
            )}
            <PrimaryBtn color={T.violet} onClick={addItem} style={{ width: "100%", justifyContent: "center" }}>Add to library</PrimaryBtn>
          </div>
        </Modal>
      )}
    </div>
  );
}






