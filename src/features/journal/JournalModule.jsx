import React, { useState, useEffect, useMemo } from "react"; import { uid, todayStr, fmtDate, fmtMoney, fmtTime12, daysAgoArr, TRANSACTION_CATEGORIES, MEMORY_CATEGORIES, MOODS, PRESET_FOODS, LEARNING_CATEGORIES, goalCountdown, nowTimeStr } from "../../shared/appSupport"; import { normalizeNutritionEntry, normalizeLearningItem, normalizeTransaction } from "../../shared/models/lifeosData"; import { T, GRAD, gradId, glow, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal, Ring } from "../../shared/ui/primitives";
import * as Icons from "lucide-react"; const { Plus, X, Trash2, Edit3, Archive, ArchiveRestore, Star, GripVertical, Download, Upload, Settings2, RotateCcw, Cloud, CloudRain, CloudSnow, Sun, MapPin, Check, Search, Calendar, Cake, Gift, Phone, Users, Lock, AlertTriangle, Utensils, Coffee, Cookie, Droplet, Timer, Play, Pause, Circle, CheckCircle2, BookOpen, GraduationCap, Flame, Target, Wallet, Dumbbell, Award, Link2, Tag, AlignLeft, ListChecks, Paperclip, SlidersHorizontal, Hourglass, Trophy, Ruler, Heart, Lightbulb, Percent, Bike, Car, Camera, Video, Plane, Send, Navigation, Route, Bell, BellRing, BellOff, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, Filter, Repeat, Minus, MoreHorizontal } = Icons;
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, ReferenceLine } from "recharts";
export function JournalModule({ journal, setJournal, onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [mood, setMood] = useState(3);
  const [text, setText] = useState("");

  const todayEntry = journal.find(j => j.date === todayStr());

  // FIX: seed mood/text from the existing entry (if any) instead of always
  // resetting to defaults — previously this silently discarded the day's
  // entry whenever "Edit today" was opened and saved without retyping.
  const openModal = () => {
    if (todayEntry) {
      setMood(todayEntry.mood);
      setText(todayEntry.text);
    } else {
      setMood(3);
      setText("");
    }
    setShowAdd(true);
  };

  const addEntry = () => {
    if (!text.trim()) return;
    const today = todayStr();
    setJournal([{ id: todayEntry?.id || uid(), date: today, mood: Math.max(0, Math.min(4, Number(mood))), text: text.trim() }, ...journal.filter(j => j.date !== today)]);
    setText(""); setMood(3); setShowAdd(false);
  };

  const remove = (id) => {
    const entry = journal.find(item => item.id === id);
    if (!entry || !window.confirm("Delete this journal entry?")) return;
    setJournal(journal.filter(j => j.id !== id));
    onDelete?.(entry);
  };

  const avgMood = journal.length ? (journal.reduce((s, j) => s + j.mood, 0) / journal.length) : 2;
  const moodTrend = useMemo(() =>
    [...journal].sort((a, b) => a.date.localeCompare(b.date)).slice(-14).map(j => ({ date: fmtDate(j.date), mood: j.mood + 1 })),
    [journal]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Eyebrow color={T.gold}>Inner Weather</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Journal</h2>
        </div>
        <PrimaryBtn color={T.gold} onClick={openModal}>
          {todayEntry ? <>Edit today</> : <><Plus size={16} /> New entry</>}
        </PrimaryBtn>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <Panel style={{ padding: 16 }}>
          <Eyebrow>Average mood</Eyebrow>
          <div style={{ fontSize: 32 }}>{MOODS[Math.round(avgMood)]}</div>
        </Panel>
        <Panel style={{ padding: 16 }} className="md:col-span-2">
          <Eyebrow>Mood trend</Eyebrow>
          <div style={{ height: 100 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={moodTrend}>
                <XAxis dataKey="date" stroke={T.muted} fontSize={10} tickLine={false} axisLine={false} />
                <YAxis domain={[1, 5]} hide />
                <Tooltip contentStyle={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text }} />
                <Line type="monotone" dataKey="mood" stroke={T.gold} strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="space-y-3">
        {journal.map(j => (
          <Panel key={j.id} style={{ padding: 16 }}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span style={{ fontSize: 22 }}>{MOODS[j.mood]}</span>
                <div>
                  <div style={{ color: T.text, fontSize: 14 }}>{fmtDate(j.date)}</div>
                </div>
              </div>
              <IconBtn title="Delete entry" danger onClick={() => remove(j.id)}><Trash2 size={14} /></IconBtn>
            </div>
            <p style={{ color: T.muted, fontSize: 14, marginTop: 8, lineHeight: 1.6 }}>{j.text}</p>
          </Panel>
        ))}
        {journal.length === 0 && <div className="text-center py-10" style={{ color: T.muted }}>No entries yet — write your first one.</div>}
      </div>

      {showAdd && (
        <Modal title={todayEntry ? "Edit today's entry" : "New journal entry"} onClose={() => setShowAdd(false)}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Mood</Eyebrow>
              <div className="flex gap-2">
                {MOODS.map((m, i) => (
                  <button key={i} aria-label={`Mood ${i + 1} of 5`} onClick={() => setMood(i)}
                    className="flex-1 py-2 rounded-lg text-xl"
                    style={{ background: mood === i ? T.gold + "33" : T.surface2, border: mood === i ? `1px solid ${T.gold}` : `1px solid ${T.line}` }}>
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Eyebrow>What's on your mind?</Eyebrow>
              <textarea
                autoFocus value={text} onChange={e => setText(e.target.value)} rows={5}
                className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none"
                style={{ background: T.surface2, border: `1px solid ${T.line}`, color: T.text, fontFamily: "Inter, sans-serif" }}
                placeholder="How did today go?"
              />
            </div>
            <PrimaryBtn color={T.gold} disabled={!text.trim()} onClick={addEntry} style={{ width: "100%", justifyContent: "center", opacity: text.trim() ? 1 : 0.55 }}>Save entry</PrimaryBtn>
          </div>
        </Modal>
      )}
    </div>
  );
}





