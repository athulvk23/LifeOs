import React, { useState, useEffect, useMemo } from "react"; import { uid, todayStr, fmtDate, fmtMoney, fmtTime12, daysAgoArr, TRANSACTION_CATEGORIES, MEMORY_CATEGORIES, MOODS, PRESET_FOODS, LEARNING_CATEGORIES, goalCountdown, nowTimeStr } from "../../shared/appSupport"; import { normalizeNutritionEntry, normalizeLearningItem, normalizeTransaction } from "../../shared/models/lifeosData"; import { T, GRAD, gradId, glow, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal, Ring } from "../../shared/ui/primitives"; import * as Icons from "lucide-react"; const { Plus, X, Trash2, Edit3, Archive, ArchiveRestore, Star, GripVertical, Download, Upload, Settings2, RotateCcw, Cloud, CloudRain, CloudSnow, Sun, MapPin, Check, Search, Calendar, Cake, Gift, Phone, Users, Lock, AlertTriangle, Utensils, Coffee, Cookie, Droplet, Timer, Play, Pause, Circle, CheckCircle2, BookOpen, GraduationCap, Flame, Target, Wallet, Dumbbell, Award, Link2, Tag, AlignLeft, ListChecks, Paperclip, SlidersHorizontal, Hourglass, Trophy, Ruler, Heart, Lightbulb, Percent, Bike, Car, Camera, Video, Plane, Send, Navigation, Route, Bell, BellRing, BellOff, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, Filter, Repeat, Minus, MoreHorizontal } = Icons; import { LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, ReferenceLine } from "recharts";
const RELATIONSHIP_TYPES = [
  { id: "Family", color: T.coral },
  { id: "Friend", color: T.sky },
  { id: "Partner", color: T.violet },
  { id: "Colleague", color: T.brass },
  { id: "Other", color: T.muted },
];
const relationshipColor = (r) => (RELATIONSHIP_TYPES.find(t => t.id === r) || RELATIONSHIP_TYPES[4]).color;

function initialsFor(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || "").join("");
}

function nextOccurrenceFromDate(fullDateStr) {
  if (!fullDateStr) return null;
  const [, m, d] = fullDateStr.split("-");
  const today = new Date(todayStr() + "T00:00:00");
  let year = today.getFullYear();
  let candidate = new Date(`${year}-${m}-${d}T00:00:00`);
  if (candidate < today) { year += 1; candidate = new Date(`${year}-${m}-${d}T00:00:00`); }
  const daysUntil = Math.round((candidate - today) / 86400000);
  return { date: candidate.toISOString().slice(0, 10), daysUntil };
}

function ageTurning(birthDateStr) {
  if (!birthDateStr) return null;
  const birthYear = parseInt(birthDateStr.slice(0, 4), 10);
  const next = nextOccurrenceFromDate(birthDateStr);
  if (!next) return null;
  return parseInt(next.date.slice(0, 4), 10) - birthYear;
}

function daysUntilColor(days) {
  if (days <= 7) return T.coral;
  if (days <= 30) return T.gold;
  return T.muted;
}

function buildUpcomingDates(people) {
  const items = [];
  people.forEach(p => {
    if (p.birthday) {
      const next = nextOccurrenceFromDate(p.birthday);
      if (next) items.push({ id: `bday-${p.id}`, personId: p.id, label: `${p.name}'s birthday${ageTurning(p.birthday) != null ? ` (turning ${ageTurning(p.birthday)})` : ""}`, date: next.date, daysUntil: next.daysUntil, icon: Cake, color: relationshipColor(p.relationship) });
    }
    (p.importantDates || []).forEach(d => {
      const next = nextOccurrenceFromDate(d.date);
      if (next) items.push({ id: `date-${d.id}`, personId: p.id, label: `${p.name}: ${d.label}`, date: next.date, daysUntil: next.daysUntil, icon: Calendar, color: relationshipColor(p.relationship) });
    });
  });
  return items.sort((a, b) => a.daysUntil - b.daysUntil);
}

function daysSince(dateStr) {
  if (!dateStr) return null;
  return Math.round((new Date(todayStr() + "T00:00:00") - new Date(dateStr + "T00:00:00")) / 86400000);
}

function UpcomingDatesPanel({ people }) {
  const upcoming = useMemo(() => buildUpcomingDates(people).filter(i => i.daysUntil <= 90).slice(0, 10), [people]);
  return (
    <Panel style={{ padding: 16 }}>
      <Eyebrow icon={Cake} color={T.coral}>Upcoming Dates</Eyebrow>
      {upcoming.length === 0 ? (
        <div style={{ color: T.muted, fontSize: 12.5, marginTop: 6 }}>Nothing in the next 90 days.</div>
      ) : (
        <div className="space-y-2 mt-2">
          {upcoming.map(i => {
            const Icon = i.icon;
            const color = daysUntilColor(i.daysUntil);
            return (
              <div key={i.id} className="flex items-center gap-2.5 text-sm">
                <Icon size={13} color={i.color} style={{ flexShrink: 0 }} />
                <span style={{ color: T.text, flex: 1 }}>{i.label}</span>
                <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 11.5, color }}>
                  {i.daysUntil === 0 ? "Today" : i.daysUntil === 1 ? "Tomorrow" : `${i.daysUntil}d`}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function GiftIdeaRow({ g, onToggle, onRemove }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <button onClick={onToggle}>
        {g.done ? <CheckCircle2 size={15} color={T.gold} /> : <Circle size={15} color={T.line} />}
      </button>
      <span style={{ color: g.done ? T.muted : T.text, textDecoration: g.done ? "line-through" : "none", flex: 1 }}>{g.text}</span>
      <IconBtn title="Remove idea" danger onClick={onRemove}><Trash2 size={13} /></IconBtn>
    </div>
  );
}

function PersonDetailDrawer({ person, onClose, onUpdate, onDelete }) {
  const [notes, setNotes] = useState(person.notes || "");
  const [newGift, setNewGift] = useState("");
  const [newDateLabel, setNewDateLabel] = useState("");
  const [newDateValue, setNewDateValue] = useState("");

  const color = relationshipColor(person.relationship);
  const saveNotes = () => onUpdate(person.id, { notes });

  const addGift = () => {
    if (!newGift.trim()) return;
    onUpdate(person.id, { giftIdeas: [...(person.giftIdeas || []), { id: uid(), text: newGift.trim(), done: false }] });
    setNewGift("");
  };
  const toggleGift = (id) => onUpdate(person.id, { giftIdeas: (person.giftIdeas || []).map(g => g.id === id ? { ...g, done: !g.done } : g) });
  const removeGift = (id) => onUpdate(person.id, { giftIdeas: (person.giftIdeas || []).filter(g => g.id !== id) });

  const addDate = () => {
    if (!newDateLabel.trim() || !newDateValue) return;
    onUpdate(person.id, { importantDates: [...(person.importantDates || []), { id: uid(), label: newDateLabel.trim(), date: newDateValue }] });
    setNewDateLabel(""); setNewDateValue("");
  };
  const removeDate = (id) => onUpdate(person.id, { importantDates: (person.importantDates || []).filter(d => d.id !== id) });

  const markContacted = () => onUpdate(person.id, { lastContact: todayStr() });

  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(6,8,11,0.6)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-sm overflow-y-auto" style={{ background: T.surface2, borderLeft: `1px solid ${T.line}` }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${T.line}` }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: color + "22", color }}>{initialsFor(person.name)}</div>
            <div style={{ fontFamily: "Fraunces, serif", fontSize: 17, color: T.text }}>{person.name}</div>
          </div>
          <IconBtn title="Close" onClick={onClose}><X size={18} /></IconBtn>
        </div>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Eyebrow>Relationship</Eyebrow>
              <Select value={RELATIONSHIP_TYPES.some(t => t.id === person.relationship) ? person.relationship : "Other"} onChange={e => onUpdate(person.id, { relationship: e.target.value })}>
                {RELATIONSHIP_TYPES.map(t => <option key={t.id}>{t.id}</option>)}
              </Select>
              {!RELATIONSHIP_TYPES.some(t => t.id === person.relationship) && (
                <Input value={person.relationship || ""} onChange={e => onUpdate(person.id, { relationship: e.target.value })} placeholder="Custom role" style={{ marginTop: 8 }} />
              )}
            </div>
            <div>
              <Eyebrow icon={Cake}>Birthday</Eyebrow>
              <Input type="date" value={person.birthday || ""} onChange={e => onUpdate(person.id, { birthday: e.target.value })} />
            </div>
          </div>

          <div>
            <Eyebrow icon={Phone}>Phone number</Eyebrow>
            <Input type="tel" value={person.phone || ""} onChange={e => onUpdate(person.id, { phone: e.target.value })} placeholder="e.g. +1 555 123 4567" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Eyebrow icon={Phone}>Staying in touch</Eyebrow>
            </div>
            <div className="flex items-center gap-3 text-sm mb-2">
              <span style={{ color: T.muted }}>
                {person.lastContact ? `Last contact: ${fmtDate(person.lastContact)} (${daysSince(person.lastContact)}d ago)` : "No contact logged yet"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={markContacted} className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: T.teal + "22", color: T.teal }}>
                Mark contacted today
              </button>
              <div className="flex items-center gap-1.5">
                <span style={{ color: T.muted, fontSize: 11.5 }}>Remind every</span>
                <Input type="number" value={person.contactFrequencyDays || ""} onChange={e => onUpdate(person.id, { contactFrequencyDays: parseInt(e.target.value, 10) || null })} style={{ width: 60 }} placeholder="days" />
              </div>
            </div>
          </div>

          <div>
            <Eyebrow icon={Calendar}>Important dates</Eyebrow>
            <div className="space-y-1.5 mb-2">
              {(person.importantDates || []).map(d => (
                <div key={d.id} className="flex items-center gap-2 text-sm">
                  <span style={{ color: T.text, flex: 1 }}>{d.label}</span>
                  <span style={{ color: T.muted, fontSize: 11.5 }}>{fmtDate(d.date)}</span>
                  <IconBtn title="Remove date" danger onClick={() => removeDate(d.id)}><Trash2 size={13} /></IconBtn>
                </div>
              ))}
              {(person.importantDates || []).length === 0 && <div style={{ color: T.muted, fontSize: 12.5 }}>Anniversaries, first-met day, etc.</div>}
            </div>
            <div className="flex gap-2">
              <Input value={newDateLabel} onChange={e => setNewDateLabel(e.target.value)} placeholder="Label" style={{ flex: 2 }} />
              <Input type="date" value={newDateValue} onChange={e => setNewDateValue(e.target.value)} style={{ flex: 1 }} />
              <button onClick={addDate} className="px-3 rounded-lg" style={{ background: T.surface, color, border: `1px solid ${T.line}` }}><Plus size={16} /></button>
            </div>
          </div>

          <div>
            <Eyebrow icon={Gift}>Gift ideas</Eyebrow>
            <div className="space-y-1.5 mb-2">
              {(person.giftIdeas || []).map(g => (
                <GiftIdeaRow key={g.id} g={g} onToggle={() => toggleGift(g.id)} onRemove={() => removeGift(g.id)} />
              ))}
              {(person.giftIdeas || []).length === 0 && <div style={{ color: T.muted, fontSize: 12.5 }}>Nothing saved yet.</div>}
            </div>
            <div className="flex gap-2">
              <Input value={newGift} onChange={e => setNewGift(e.target.value)} placeholder="Add an idea…" onKeyDown={e => e.key === "Enter" && addGift()} />
              <button onClick={addGift} className="px-3 rounded-lg" style={{ background: T.surface, color: T.gold, border: `1px solid ${T.line}` }}><Plus size={16} /></button>
            </div>
          </div>

          <div>
            <Eyebrow icon={AlignLeft}>Notes</Eyebrow>
            <textarea
              value={notes} onChange={e => setNotes(e.target.value)} onBlur={saveNotes} rows={4}
              className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none"
              style={{ background: T.surface, border: `1px solid ${T.line}`, color: T.text, fontFamily: "Inter, sans-serif" }}
              placeholder="Likes, dislikes, things to remember…"
            />
          </div>

          <button onClick={() => { onDelete(person.id); onClose(); }} className="flex items-center gap-2 text-sm font-medium" style={{ color: T.coral }}>
            <Trash2 size={15} /> Remove person
          </button>
        </div>
      </div>
    </div>
  );
}

function PersonCard({ person, onUpdate, onDelete, onOpenDetail, onTogglePin }) {
  const color = relationshipColor(person.relationship);
  const nextDates = useMemo(() => buildUpcomingDates([person]), [person]);
  const soonest = nextDates[0];
  const pendingGifts = (person.giftIdeas || []).filter(g => !g.done).length;

  const dSince = daysSince(person.lastContact);
  const overdue = person.contactFrequencyDays && (dSince == null || dSince >= person.contactFrequencyDays);

  return (
    <Panel style={{ padding: 16 }}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: color + "22", color }}>
            {initialsFor(person.name)}
          </div>
          <div>
            <button onClick={onOpenDetail} className="text-left">
              <div style={{ fontFamily: "Fraunces, serif", fontSize: 16, color: T.text }}>{person.name}</div>
            </button>
            <div className="text-xs font-semibold uppercase tracking-widest" style={{ color }}>{person.relationship}</div>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <IconBtn title={person.pinned ? "Unpin" : "Pin"} onClick={onTogglePin}>
            <Star size={14} color={person.pinned ? T.gold : T.muted} fill={person.pinned ? T.gold : "none"} />
          </IconBtn>
          <IconBtn title="Remove" danger onClick={onDelete}><Trash2 size={14} /></IconBtn>
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        {person.phone && (
          <a href={`tel:${person.phone}`} className="flex items-center gap-1.5 text-xs" style={{ color: T.teal }}>
            <Phone size={12} /> {person.phone}
          </a>
        )}
        {soonest && (
          <div className="flex items-center gap-1.5 text-xs" style={{ color: daysUntilColor(soonest.daysUntil) }}>
            <Cake size={12} /> {soonest.label.replace(`${person.name}'s `, "").replace(`${person.name}: `, "")} — {soonest.daysUntil === 0 ? "today" : soonest.daysUntil === 1 ? "tomorrow" : `in ${soonest.daysUntil}d`}
          </div>
        )}
        {overdue && (
          <div className="flex items-center gap-1.5 text-xs" style={{ color: T.coral }}>
            <Phone size={12} /> Reach out — {dSince != null ? `it's been ${dSince}d` : "no contact logged yet"}
          </div>
        )}
        {pendingGifts > 0 && (
          <div className="flex items-center gap-1.5 text-xs" style={{ color: T.gold }}>
            <Gift size={12} /> {pendingGifts} gift idea{pendingGifts === 1 ? "" : "s"} saved
          </div>
        )}
      </div>

      <button onClick={onOpenDetail} className="mt-3 text-xs font-semibold" style={{ color: T.muted }}>View details →</button>
    </Panel>
  );
}

export function RelationshipsModule({ people, setPeople, onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("Friend");
  const [customRole, setCustomRole] = useState("");
  const [phone, setPhone] = useState("");
  const [birthday, setBirthday] = useState("");
  const [filter, setFilter] = useState("all");
  const [detailId, setDetailId] = useState(null);

  const addPerson = () => {
    if (!name.trim()) return;
    const role = relationship === "Custom" ? customRole.trim() : relationship;
    setPeople([{
      id: uid(), name: name.trim(), relationship: role || "Other", phone: phone.trim(), birthday, pinned: false,
      lastContact: "", contactFrequencyDays: null, importantDates: [], giftIdeas: [], notes: "",
    }, ...people]);
    setName(""); setBirthday(""); setRelationship("Friend"); setCustomRole(""); setPhone(""); setShowAdd(false);
  };

  const updatePerson = (id, updates) => setPeople(people.map(p => p.id === id ? { ...p, ...updates } : p));
  const removePerson = (id) => {
    const person = people.find(item => item.id === id);
    if (!person || !window.confirm(`Remove ${person.name} from your network?`)) return;
    setPeople(people.filter(p => p.id !== id));
    onDelete?.(person);
    if (detailId === id) setDetailId(null);
  };
  const togglePin = (id) => setPeople(people.map(p => p.id === id ? { ...p, pinned: !p.pinned } : p));

  const visible = people
    .filter(p => filter === "all" || p.relationship === filter)
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

  const customRoles = Array.from(new Set(people.map(p => p.relationship).filter(role => role && !RELATIONSHIP_TYPES.some(t => t.id === role))));
  const relationshipFilters = [
    { id: "all", label: "All" },
    ...RELATIONSHIP_TYPES.filter(t => t.id !== "Other"),
    ...customRoles.map(role => ({ id: role, label: role, color: T.muted })),
    RELATIONSHIP_TYPES.find(t => t.id === "Other"),
  ];

  const stats = useMemo(() => {
    const upcoming30 = buildUpcomingDates(people).filter(i => i.daysUntil <= 30).length;
    const overdueCount = people.filter(p => {
      if (!p.contactFrequencyDays) return false;
      const d = daysSince(p.lastContact);
      return d == null || d >= p.contactFrequencyDays;
    }).length;
    const giftCount = people.reduce((s, p) => s + (p.giftIdeas || []).filter(g => !g.done).length, 0);
    return { total: people.length, upcoming30, overdueCount, giftCount };
  }, [people]);

  const detailPerson = people.find(p => p.id === detailId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Eyebrow color={T.coral}>Staying Connected</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Network</h2>
        </div>
        <PrimaryBtn color={T.coral} onClick={() => setShowAdd(true)}><Plus size={16} /> Add person</PrimaryBtn>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Panel style={{ padding: 16 }}>
          <Eyebrow>People</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.text }}>{stats.total}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.gold}>Next 30 days</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.gold }}>{stats.upcoming30}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.coral}>Reach out</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.coral }}>{stats.overdueCount}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.violet}>Gift ideas</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.violet }}>{stats.giftCount}</div>
        </Panel>
      </div>

      <UpcomingDatesPanel people={people} />

      <div className="flex flex-wrap gap-2">
        {relationshipFilters.map(f => {
          const active = filter === f.id;
          const color = f.color || T.muted;
          const count = f.id === "all" ? people.length : people.filter(p => p.relationship === f.id).length;
          return (
            <button key={f.id} onClick={() => setFilter(f.id)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ background: active ? color + "22" : T.surface2, color: active ? color : T.muted, border: `1px solid ${active ? color : T.line}` }}>
              {f.label || f.id} <span style={{ opacity: 0.75 }}>({count})</span>
            </button>
          );
        })}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {visible.map(p => (
          <PersonCard
            key={p.id} person={p}
            onUpdate={(updates) => updatePerson(p.id, updates)}
            onDelete={() => removePerson(p.id)}
            onOpenDetail={() => setDetailId(p.id)}
            onTogglePin={() => togglePin(p.id)}
          />
        ))}
        {visible.length === 0 && (
          <div className="col-span-2 text-center py-10" style={{ color: T.muted }}>
            {people.length === 0 ? "No one added yet — start with the people who matter most." : "No one matches this filter."}
          </div>
        )}
      </div>

      {showAdd && (
        <Modal title="Add person" onClose={() => setShowAdd(false)}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Name</Eyebrow>
              <Input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Priya Sharma" onKeyDown={e => e.key === "Enter" && addPerson()} />
            </div>
            <div>
              <Eyebrow>Relationship</Eyebrow>
              <Select value={relationship} onChange={e => setRelationship(e.target.value)}>
                {RELATIONSHIP_TYPES.filter(t => t.id !== "Other").map(t => <option key={t.id}>{t.id}</option>)}
                {customRoles.map(role => <option key={role}>{role}</option>)}
                <option>Other</option>
                <option>Custom</option>
              </Select>
            </div>
            {relationship === "Custom" && (
              <div>
                <Eyebrow>Custom role</Eyebrow>
                <Input value={customRole} onChange={e => setCustomRole(e.target.value)} placeholder="e.g. Mentor, Neighbor" />
              </div>
            )}
            <div>
              <Eyebrow icon={Phone}>Phone number (optional)</Eyebrow>
              <Input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. +1 555 123 4567" />
            </div>
            <div>
              <Eyebrow icon={Cake}>Birthday (optional)</Eyebrow>
              <Input type="date" value={birthday} onChange={e => setBirthday(e.target.value)} />
            </div>
            <PrimaryBtn color={T.coral} onClick={addPerson} style={{ width: "100%", justifyContent: "center" }}>Add person</PrimaryBtn>
          </div>
        </Modal>
      )}

      {detailPerson && (
        <PersonDetailDrawer person={detailPerson} onClose={() => setDetailId(null)} onUpdate={updatePerson} onDelete={removePerson} />
      )}
    </div>
  );
}

function extractYouTubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function MemoryFeed({ trips, setTrips, readPhotoFile }) {
  const [editingId, setEditingId] = useState(null);
  const [openForm, setOpenForm] = useState(false);
  const [form, setForm] = useState({ title: "", story: "", details: "", location: "", photoUrl: "", visibility: "private", date: todayStr() });
  const memories = trips.filter(t => t.memory);

  const resetForm = () => { setForm({ title: "", story: "", details: "", location: "", photoUrl: "", visibility: "private", date: todayStr() }); setEditingId(null); setOpenForm(false); };
  const saveMemory = () => {
    if (!form.title.trim() || !form.photoUrl) return;
    const memory = { memory: true, title: form.title.trim(), notes: form.story.trim(), details: form.details.trim(), location: form.location.trim(), photoUrl: form.photoUrl, visibility: form.visibility, date: form.date, createdAt: form.date || todayStr() };
    setTrips(previous => editingId ? previous.map(item => item.id === editingId ? { ...item, ...memory } : item) : [{ id: uid(), ...memory }, ...previous]);
    resetForm();
  };
  const editMemory = (memory) => { setEditingId(memory.id); setForm({ title: memory.title || "", story: memory.notes || "", details: memory.details || "", location: memory.location || "", photoUrl: memory.photoUrl || "", visibility: memory.visibility || "private", date: memory.date || memory.createdAt || todayStr() }); setOpenForm(true); };
  const deleteMemory = (id) => setTrips(previous => previous.filter(item => item.id !== id));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3"><Eyebrow icon={Camera}>Public & private memories</Eyebrow><button onClick={() => { resetForm(); setOpenForm(true); }} className="text-xs font-semibold" style={{ color: T.violet }}><Plus size={14} /> Add memory</button></div>
      {openForm && <Panel style={{ padding: 16 }}><div className="space-y-3"><Input autoFocus value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Memory title" /><textarea value={form.story} onChange={e => setForm({ ...form, story: e.target.value })} rows={3} className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none" style={{ background: T.surface, border: `1px solid ${T.line}`, color: T.text }} placeholder="Caption or trip story" /><Input value={form.details} onChange={e => setForm({ ...form, details: e.target.value })} placeholder="Optional details" /><Input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Location" /><Input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /><Input value={form.photoUrl.startsWith("data:") ? "Photo selected" : form.photoUrl} onChange={e => setForm({ ...form, photoUrl: e.target.value })} placeholder="Photo URL" /><input type="file" accept="image/*" onChange={e => readPhotoFile(e, "photoUrl", setForm)} className="w-full text-xs" style={{ color: T.muted }} /><Select value={form.visibility} onChange={e => setForm({ ...form, visibility: e.target.value })}><option value="private">Private</option><option value="public">Public</option></Select><div className="flex gap-2"><PrimaryBtn color={T.violet} onClick={saveMemory}>{editingId ? "Save changes" : "Save memory"}</PrimaryBtn>{editingId && <button onClick={resetForm} className="text-xs" style={{ color: T.muted }}>Cancel</button>}</div></div></Panel>}
      {memories.length === 0 ? <Panel style={{ padding: 18 }}><div style={{ color: T.muted }}>No memories yet.</div></Panel> : <div className="space-y-5">{memories.map(memory => <Panel key={memory.id} style={{ padding: 0, overflow: "hidden" }}><img src={memory.photoUrl} alt={memory.title} className="w-full max-h-[26rem] object-cover" /><div className="p-4"><div className="flex items-start justify-between gap-3"><div><div style={{ fontFamily: "Fraunces, serif", fontSize: 20, color: T.text }}>{memory.title}</div><div className="text-xs mt-1" style={{ color: T.muted }}>{memory.date || memory.createdAt}{memory.location ? ` · ${memory.location}` : ""} · {memory.visibility === "public" ? "Public" : "Private"}</div></div><div className="flex gap-1"><IconBtn title="Edit memory" onClick={() => editMemory(memory)}><Edit3 size={14} /></IconBtn><IconBtn title="Delete memory" danger onClick={() => deleteMemory(memory.id)}><Trash2 size={14} /></IconBtn></div></div>{memory.notes && <div className="text-sm mt-3" style={{ color: T.text }}>{memory.notes}</div>}{memory.details && <div className="text-xs mt-2" style={{ color: T.muted }}>{memory.details}</div>}</div></Panel>)}</div>}
    </div>
  );
}

function ClubFeed({ clubs, updateJourneyData, onAddClub }) {
  const [memberDraft, setMemberDraft] = useState({});
  const [linkDraft, setLinkDraft] = useState({});
  const [postDraft, setPostDraft] = useState({});
  const updateClub = (id, updates) => updateJourneyData({ clubs: clubs.map(club => club.id === id ? { ...club, ...updates } : club) });
  const addMember = (club) => { const name = (memberDraft[club.id] || "").trim(); if (!name) return; updateClub(club.id, { members: [...(club.members || []), { id: uid(), name }] }); setMemberDraft({ ...memberDraft, [club.id]: "" }); };
  const addLink = (club) => { const url = (linkDraft[club.id] || "").trim(); if (!url) return; updateClub(club.id, { links: [...(club.links || []), { id: uid(), url }] }); setLinkDraft({ ...linkDraft, [club.id]: "" }); };
  const addPost = (club) => { const text = (postDraft[club.id] || "").trim(); if (!text) return; updateClub(club.id, { posts: [{ id: uid(), text, date: todayStr(), visibility: club.visibility || "private" }, ...(club.posts || [])] }); setPostDraft({ ...postDraft, [club.id]: "" }); };
  return <div className="space-y-3"><div className="flex items-center justify-between"><Eyebrow icon={Users}>Ride clubs</Eyebrow><button onClick={onAddClub} className="text-xs font-semibold" style={{ color: T.violet }}><Plus size={14} /> Add club</button></div>{clubs.length === 0 ? <Panel style={{ padding: 18 }}><div style={{ color: T.muted }}>No clubs yet. Add a club for group rides.</div></Panel> : clubs.map(club => <Panel key={club.id} style={{ padding: 16 }}><div className="flex items-start justify-between"><div><div className="text-sm font-semibold" style={{ color: T.text }}>{club.name}</div><div className="text-xs" style={{ color: T.muted }}>{club.description || "Group ride club"}</div></div><IconBtn title="Remove club" danger onClick={() => updateJourneyData({ clubs: clubs.filter(item => item.id !== club.id) })}><Trash2 size={14} /></IconBtn></div><div className="mt-3"><Eyebrow>Members / riders</Eyebrow><div className="flex flex-wrap gap-2 mt-1">{(club.members || []).map(member => <span key={member.id} className="text-xs px-2 py-1 rounded-full" style={{ background: T.surface, color: T.text }}>{member.name}<button className="ml-1" onClick={() => updateClub(club.id, { members: club.members.filter(item => item.id !== member.id) })} style={{ color: T.coral }}>×</button></span>)}</div><div className="flex gap-2 mt-2"><Input value={memberDraft[club.id] || ""} onChange={e => setMemberDraft({ ...memberDraft, [club.id]: e.target.value })} placeholder="Add rider" /><button onClick={() => addMember(club)} className="px-3 rounded-lg" style={{ color: T.violet, border: `1px solid ${T.line}` }}><Plus size={15} /></button></div></div><div className="mt-3"><Eyebrow icon={Link2}>Ride / event links</Eyebrow><div className="space-y-1 mt-1">{(club.links || []).map(link => <div key={link.id} className="flex items-center gap-2 text-xs"><a href={link.url} target="_blank" rel="noreferrer" style={{ color: T.sky, flex: 1 }}>{link.url}</a><IconBtn title="Remove link" danger onClick={() => updateClub(club.id, { links: club.links.filter(item => item.id !== link.id) })}><Trash2 size={12} /></IconBtn></div>)}</div><div className="flex gap-2 mt-2"><Input value={linkDraft[club.id] || ""} onChange={e => setLinkDraft({ ...linkDraft, [club.id]: e.target.value })} placeholder="https://ride-event.example" /><button onClick={() => addLink(club)} className="px-3 rounded-lg" style={{ color: T.violet, border: `1px solid ${T.line}` }}><Plus size={15} /></button></div></div></Panel>)}</div>;
}

function VehicleFeed({ vehicles, updateJourneyData, readPhotoFile }) {
  const [selectedId, setSelectedId] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", type: "bike", details: "", photo: "" });
  const selected = vehicles.find(vehicle => vehicle.id === selectedId);
  const saveVehicle = () => {
    if (!form.name.trim()) return;
    updateJourneyData({ vehicles: [{ id: uid(), name: form.name.trim(), type: form.type, details: form.details.trim(), photos: form.photo ? [{ id: uid(), photo: form.photo, date: todayStr(), caption: "", note: "" }] : [] }, ...vehicles] });
    setForm({ name: "", type: "bike", details: "", photo: "" }); setShowAdd(false);
  };
  const updateVehicle = (id, updates) => updateJourneyData({ vehicles: vehicles.map(vehicle => vehicle.id === id ? { ...vehicle, ...updates } : vehicle) });
  const addPhoto = (vehicle, event) => {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => updateVehicle(vehicle.id, { photos: [...(vehicle.photos || []), { id: uid(), photo: reader.result, date: todayStr(), caption: "", note: "" }] });
    reader.readAsDataURL(file);
  };
  const removePhoto = (vehicle, photoId) => updateVehicle(vehicle.id, { photos: (vehicle.photos || []).filter(photo => photo.id !== photoId) });
  return <div className="space-y-4"><div className="flex items-center justify-between"><Eyebrow icon={Car}>Vehicle garage</Eyebrow><button onClick={() => setShowAdd(!showAdd)} className="text-xs font-semibold" style={{ color: T.violet }}><Plus size={14} /> Add vehicle</button></div>{showAdd && <Panel style={{ padding: 16 }}><div className="space-y-2"><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Vehicle name" /><Select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}><option value="bike">Bike</option><option value="car">Car</option></Select><Input value={form.details} onChange={e => setForm({ ...form, details: e.target.value })} placeholder="Model or details" /><Input value={form.photo.startsWith("data:") ? "Photo selected" : form.photo} onChange={e => setForm({ ...form, photo: e.target.value })} placeholder="Main photo URL (optional)" /><input type="file" accept="image/*" onChange={e => readPhotoFile(e, "photo", setForm)} className="w-full text-xs" style={{ color: T.muted }} /><PrimaryBtn color={T.violet} onClick={saveVehicle}>Save vehicle</PrimaryBtn></div></Panel>}{selected && <Panel style={{ padding: 16 }}><div className="flex items-center justify-between"><div><div style={{ fontFamily: "Fraunces, serif", fontSize: 20, color: T.text }}>{selected.name}</div><div className="text-xs" style={{ color: T.muted }}>{selected.type} {selected.details ? `· ${selected.details}` : ""}</div></div><button onClick={() => setSelectedId(null)} className="text-xs" style={{ color: T.muted }}>Back</button></div><div className="grid sm:grid-cols-2 gap-3 mt-4">{(selected.photos || []).sort((a, b) => (a.date || "").localeCompare(b.date || "")).map(photo => <div key={photo.id} className="space-y-1"><img src={photo.photo} alt={photo.caption || selected.name} className="w-full aspect-square object-cover rounded-lg" /><div className="text-xs" style={{ color: T.muted }}>{photo.date || "Undated"}{photo.caption ? ` · ${photo.caption}` : ""}</div><IconBtn title="Delete photo" danger onClick={() => removePhoto(selected, photo.id)}><Trash2 size={13} /></IconBtn></div>)}</div><input type="file" accept="image/*" onChange={e => addPhoto(selected, e)} className="w-full text-xs mt-3" style={{ color: T.muted }} /></Panel>}{!selected && (vehicles.length === 0 ? <Panel style={{ padding: 18 }}><div style={{ color: T.muted }}>No vehicles saved yet.</div></Panel> : <div className="space-y-5">{vehicles.map(vehicle => { const mainPhoto = vehicle.photos?.[0]?.photo || vehicle.photo || ""; return <Panel key={vehicle.id} style={{ padding: 0, overflow: "hidden", cursor: "pointer" }} onClick={() => setSelectedId(vehicle.id)}><div className="flex items-center gap-3 p-3"><div className="w-16 h-16 rounded-lg overflow-hidden flex items-center justify-center" style={{ background: T.violet + "18", color: T.violet }}>{mainPhoto ? <img src={mainPhoto} alt={vehicle.name} className="w-full h-full object-cover" /> : <Car size={22} />}</div><div><div className="text-sm font-semibold" style={{ color: T.text }}>{vehicle.name}</div><div className="text-xs" style={{ color: T.muted }}>{vehicle.type} · {(vehicle.photos || []).length} photos</div></div></div></Panel>; })}</div>)}</div>;
}

function VehiclePhotoDetails({ vehicle, updateVehicle }) {
  const [name, setName] = useState(vehicle.name || "");
  const [details, setDetails] = useState(vehicle.details || "");
  const saveDetails = () => updateVehicle({ name: name.trim() || vehicle.name, details: details.trim() });
  const updatePhoto = (photoId, updates) => updateVehicle({ photos: (vehicle.photos || []).map(photo => photo.id === photoId ? { ...photo, ...updates } : photo) });
  return <div className="mt-4 space-y-2"><Eyebrow>Edit vehicle</Eyebrow><Input value={name} onChange={e => setName(e.target.value)} placeholder="Vehicle name" /><Input value={details} onChange={e => setDetails(e.target.value)} placeholder="Vehicle details" /><button onClick={saveDetails} className="text-xs font-semibold" style={{ color: T.violet }}>Save vehicle details</button>{(vehicle.photos || []).map(photo => <div key={photo.id} className="grid grid-cols-3 gap-2"><Input type="date" value={photo.date || ""} onChange={e => updatePhoto(photo.id, { date: e.target.value })} /><Input value={photo.caption || ""} onChange={e => updatePhoto(photo.id, { caption: e.target.value })} placeholder="Caption" /><Input value={photo.note || ""} onChange={e => updatePhoto(photo.id, { note: e.target.value })} placeholder="Note" /></div>)}</div>;
}

function VehicleManagement({ vehicles, updateJourneyData }) {
  const [selectedId, setSelectedId] = useState(vehicles[0]?.id || "");
  const vehicle = vehicles.find(item => item.id === selectedId);
  if (!vehicle) return null;
  const updateVehicle = (updates) => updateJourneyData({ vehicles: vehicles.map(item => item.id === vehicle.id ? { ...item, ...updates } : item) });
  const removeVehicle = () => { updateJourneyData({ vehicles: vehicles.filter(item => item.id !== vehicle.id) }); setSelectedId(vehicles.find(item => item.id !== vehicle.id)?.id || ""); };
  const updatePhoto = (photoId, updates) => updateVehicle({ photos: (vehicle.photos || []).map(photo => photo.id === photoId ? { ...photo, ...updates } : photo) });
  return <Panel style={{ padding: 16 }}><div className="flex items-center justify-between gap-3"><Eyebrow>Edit garage item</Eyebrow><Select value={selectedId} onChange={e => setSelectedId(e.target.value)}>{vehicles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></div><div className="grid sm:grid-cols-2 gap-2 mt-3"><Input value={vehicle.name} onChange={e => updateVehicle({ name: e.target.value })} placeholder="Vehicle name" /><Input value={vehicle.details || ""} onChange={e => updateVehicle({ details: e.target.value })} placeholder="Vehicle details" /></div><button onClick={removeVehicle} className="text-xs mt-2" style={{ color: T.coral }}>Delete vehicle</button>{(vehicle.photos || []).length > 0 && <div className="space-y-2 mt-4">{vehicle.photos.map(photo => <div key={photo.id} className="grid grid-cols-[64px_1fr_1fr_1fr_auto] gap-2 items-center"><img src={photo.photo} alt="" className="w-16 h-16 rounded-lg object-cover" /><Input type="date" value={photo.date || ""} onChange={e => updatePhoto(photo.id, { date: e.target.value })} /><Input value={photo.caption || ""} onChange={e => updatePhoto(photo.id, { caption: e.target.value })} placeholder="Caption" /><Input value={photo.note || ""} onChange={e => updatePhoto(photo.id, { note: e.target.value })} placeholder="Note" /><IconBtn title="Delete photo" danger onClick={() => updateVehicle({ photos: vehicle.photos.filter(item => item.id !== photo.id) })}><Trash2 size={13} /></IconBtn></div>)}</div>}</Panel>;
}

function ClubPosts({ clubs, updateJourneyData }) {
  const [draft, setDraft] = useState({});
  const addPost = (club) => {
    const text = (draft[club.id] || "").trim();
    if (!text) return;
    updateJourneyData({ clubs: clubs.map(item => item.id === club.id ? { ...item, posts: [{ id: uid(), text, date: todayStr(), visibility: club.visibility || "private" }, ...(item.posts || [])] } : item) });
    setDraft({ ...draft, [club.id]: "" });
  };
  return <div className="space-y-3">{clubs.map(club => <Panel key={club.id} style={{ padding: 16 }}><div className="flex items-center gap-2 mb-2"><div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center" style={{ background: T.violet + "22", color: T.violet }}>{club.photo ? <img src={club.photo} alt={club.name} className="w-full h-full object-cover" /> : <Users size={15} />}</div><div style={{ fontFamily: "Fraunces, serif", fontSize: 17, color: T.text }}>{club.name} feed</div></div><div className="flex gap-2"><Input value={draft[club.id] || ""} onChange={e => setDraft({ ...draft, [club.id]: e.target.value })} placeholder="Add a ride update" /><button onClick={() => addPost(club)} className="px-3 rounded-lg" style={{ color: T.violet, border: `1px solid ${T.line}` }}><Send size={14} /></button></div><div className="space-y-2 mt-3">{(club.posts || []).map(post => <div key={post.id} className="text-sm" style={{ color: T.text }}><div>{post.text}</div><div className="text-xs" style={{ color: T.muted }}>{post.date} · {post.visibility === "public" ? "Public" : "Private"}</div></div>)}</div></Panel>)}</div>;
}

function JourneyMainGallery({ trip, updateTrip }) {
  const legacyPhoto = trip.photoUrl ? [{ id: "legacy-main", photo: trip.photoUrl, date: trip.startDate || trip.createdAt || todayStr() }] : [];
  const photos = Array.isArray(trip.mainPhotos) ? trip.mainPhotos : legacyPhoto;
  const [index, setIndex] = useState(0);
  if (!photos.length) return null;
  const current = photos[Math.min(index, photos.length - 1)];
  const move = (direction) => setIndex(previous => (previous + direction + photos.length) % photos.length);
  const makeMain = () => {
    const selected = photos[Math.min(index, photos.length - 1)];
    updateTrip({ mainPhotos: [selected, ...photos.filter(photo => photo.id !== selected.id)], photoUrl: selected.photo });
    setIndex(0);
  };
  return <div className="mb-3"><div className="relative overflow-hidden rounded-lg"><img src={current.photo} alt={`${trip.title} main journey photo`} className="w-full max-h-64 object-cover" />{photos.length > 1 && <><button onClick={() => move(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronLeft size={16} /></button><button onClick={() => move(1)} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronRight size={16} /></button></>}</div><div className="flex items-center justify-between gap-2 mt-1.5"><span className="text-xs" style={{ color: T.muted }}>{index + 1} / {photos.length}</span><button onClick={makeMain} className="text-xs font-semibold" style={{ color: T.violet }}>{index === 0 ? "Main photo" : "Make this main"}</button></div></div>;
}

function JourneySnapshots({ trip, updateTrip, destinationId = "", label = "Snapshots" }) {
  const [open, setOpen] = useState(false);
  const [selectedDestinationId, setSelectedDestinationId] = useState(destinationId || "");
  const addSnapshot = (event) => {
    const files = Array.from(event.target.files || []).filter(file => file.type.startsWith("image/"));
    if (!files.length) return;
    const readFile = (file) => new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
    (async () => {
      const legacyMain = trip.photoUrl ? [{ id: "legacy-main", photo: trip.photoUrl, date: trip.startDate || trip.createdAt || todayStr() }] : [];
      let mainPhotos = Array.isArray(trip.mainPhotos) ? trip.mainPhotos : legacyMain;
      const newSnapshots = [];
      for (const file of files) {
        const photo = await readFile(file);
        const snapshot = { id: uid(), photo, date: new Date().toISOString(), destinationId: selectedDestinationId || trip.destinations?.[trip.destinations.length - 1]?.id || "" };
        if (selectedDestinationId) newSnapshots.push(snapshot);
        else mainPhotos = [{ ...snapshot, date: new Date().toISOString() }, ...mainPhotos];
      }
      updateTrip({ mainPhotos, snapshots: [...(trip.snapshots || []), ...newSnapshots], photoUrl: mainPhotos[0]?.photo || trip.photoUrl || "" });
      event.target.value = "";
    })();
  };
  const promoteSnapshot = (snapshot) => {
    const legacyMain = trip.photoUrl ? [{ id: "legacy-main", photo: trip.photoUrl, date: trip.startDate || trip.createdAt || todayStr() }] : [];
    const mainPhotos = Array.isArray(trip.mainPhotos) ? trip.mainPhotos : legacyMain;
    updateTrip({ mainPhotos: [snapshot, ...mainPhotos], photoUrl: snapshot.photo, snapshots: (trip.snapshots || []).filter(item => item.id !== snapshot.id) });
  };
  const updateSnapshot = (snapshotId, updates) => updateTrip({ snapshots: (trip.snapshots || []).map(snapshot => snapshot.id === snapshotId ? { ...snapshot, ...updates } : snapshot) });
  return <div className="mt-3"><button onClick={() => setOpen(!open)} className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: T.violet }}><Camera size={13} /> {label} ({(trip.snapshots || []).filter(snapshot => !destinationId || snapshot.destinationId === destinationId).length})</button>{open && <div className="mt-2 space-y-2"><Select value={selectedDestinationId} onChange={e => setSelectedDestinationId(e.target.value)}><option value="">Main journey photos</option>{(trip.destinations || []).map(destination => <option key={destination.id} value={destination.id}>{destination.label}</option>)}</Select><input type="file" accept="image/*" multiple onChange={addSnapshot} className="w-full text-xs" style={{ color: T.muted }} /><div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{(trip.snapshots || []).filter(snapshot => !destinationId || snapshot.destinationId === destinationId).sort((a, b) => a.date.localeCompare(b.date)).map(snapshot => <div key={snapshot.id} className="relative"><img src={snapshot.photo} alt="Journey snapshot" className="w-full aspect-square object-cover rounded-lg" /><Select value={snapshot.destinationId || ""} onChange={e => updateSnapshot(snapshot.id, { destinationId: e.target.value })} style={{ marginTop: 6 }}><option value="">Main journey photos</option>{(trip.destinations || []).map(destination => <option key={destination.id} value={destination.id}>{destination.label}</option>)}</Select><Input value={snapshot.location || ""} onChange={e => updateSnapshot(snapshot.id, { location: e.target.value })} placeholder="Location / tag" style={{ marginTop: 6 }} /><Input value={snapshot.caption || ""} onChange={e => updateSnapshot(snapshot.id, { caption: e.target.value })} placeholder="Caption (optional)" style={{ marginTop: 6 }} /><button onClick={() => promoteSnapshot(snapshot)} className="w-full text-[10px] font-semibold mt-1" style={{ color: T.violet }}>Make main</button><button onClick={() => updateTrip({ snapshots: trip.snapshots.filter(item => item.id !== snapshot.id) })} className="absolute top-1 right-1 w-5 h-5 rounded-full text-xs" style={{ background: T.surface2, color: T.coral }}>×</button></div>)}</div></div>}</div>;
}

function RideMemoryFeed({ rides, updateTrip, onEditRide }) {
  const [indexes, setIndexes] = useState({});
  const mediaFor = (ride) => {
    const legacy = ride.photoUrl ? [{ id: "legacy-main", photo: ride.photoUrl, date: ride.startDate || ride.createdAt || todayStr(), main: true }] : [];
    const main = Array.isArray(ride.mainPhotos) ? ride.mainPhotos.map(photo => ({ ...photo, main: true })) : legacy;
    const snapshots = (ride.snapshots || []).map(snapshot => ({ ...snapshot, main: false }));
    return [...main, ...snapshots];
  };
  return <div className="space-y-5">{rides.map(ride => { const media = mediaFor(ride); const index = Math.min(indexes[ride.id] || 0, Math.max(media.length - 1, 0)); const current = media[index]; const setIndex = direction => setIndexes(previous => ({ ...previous, [ride.id]: media.length ? (index + direction + media.length) % media.length : 0 })); const removeCurrent = () => { if (!current) return; if (current.main) { const nextMain = (ride.mainPhotos || media.filter(item => item.main)).filter(photo => photo.id !== current.id); updateTrip(ride.id, { mainPhotos: nextMain, photoUrl: nextMain[0]?.photo || "" }); } else updateTrip(ride.id, { snapshots: (ride.snapshots || []).filter(snapshot => snapshot.id !== current.id) }); }; return <Panel key={ride.id} style={{ padding: 0, overflow: "hidden" }}><div className="relative">{current ? <img src={current.photo} alt={ride.title} className="w-full max-h-[28rem] object-cover" /> : <div className="h-48 flex items-center justify-center" style={{ background: T.surface, color: T.muted }}><Camera size={24} /></div>}{media.length > 1 && <><button onClick={() => setIndex(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronLeft size={16} /></button><button onClick={() => setIndex(1)} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronRight size={16} /></button></>}</div><div className="p-4"><div className="flex items-start justify-between gap-3"><div><div className="text-xs font-semibold uppercase tracking-widest" style={{ color: T.violet }}>{ride.destination || ride.startLocation || "Journey"}</div><div style={{ fontFamily: "Fraunces, serif", fontSize: 21, color: T.text }}>{ride.title}</div><div className="text-xs mt-1" style={{ color: T.muted }}>{ride.startDate || ride.createdAt} · {ride.rideType === "car" ? "Car" : "Bike"} · {ride.distance || 0} km</div></div><div className="flex gap-1"><IconBtn title="Edit ride" onClick={() => onEditRide(ride)}><Edit3 size={14} /></IconBtn>{current && <IconBtn title="Delete current image" danger onClick={removeCurrent}><Trash2 size={14} /></IconBtn>}</div></div>{current?.location && <div className="text-xs mt-2" style={{ color: T.muted }}>{current.location}</div>}{current?.caption && <div className="text-sm mt-2" style={{ color: T.text }}>{current.caption}</div>}{ride.notes && <div className="text-sm mt-2" style={{ color: T.text }}>{ride.notes}</div>}{ride.route && <div className="text-xs mt-2" style={{ color: T.muted }}>Route: {ride.route}</div>}{media.length > 1 && <div className="text-xs mt-2" style={{ color: T.muted }}>{index + 1} / {media.length}</div>}</div></Panel>; })}</div>;
}

function JourneyRouteMap({ destinations }) {
  const points = (destinations || []).filter(destination => destination.label?.trim());
  if (!points.length) return <div className="text-xs" style={{ color: T.muted }}>Add destinations to build the route.</div>;
  const mapUrl = `https://www.google.com/maps/dir/${points.map(point => encodeURIComponent(point.label)).join("/")}`;
  return <div className="space-y-2"><div className="relative rounded-lg p-4" style={{ background: T.surface, border: `1px solid ${T.line}` }}><div className="absolute left-7 top-8 bottom-8" style={{ width: 2, background: T.violet + "66" }} />{points.map((point, index) => <div key={point.id} className="relative flex items-center gap-3 py-2"><div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: T.violet, color: "white", zIndex: 1 }}>{index + 1}</div><div><div className="text-sm" style={{ color: T.text }}>{point.label}</div><div className="text-[11px]" style={{ color: T.muted }}>{point.date || "No date"}</div></div></div>)}</div><a href={mapUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold" style={{ color: T.violet }}><MapPin size={12} /> Open route in Maps</a></div>;
}

function JourneyDestinationTimeline({ trip, updateTrip }) {
  const [expanded, setExpanded] = useState({});
  const destinations = trip.destinations || [];
  if (!destinations.length) return null;
  return <div className="space-y-2">{destinations.map((destination, index) => { const open = expanded[destination.id]; const distance = Number(destination.distance) || 0; return <div key={destination.id} className="rounded-lg" style={{ border: `1px solid ${T.line}`, background: T.surface2 }}><button onClick={() => setExpanded(previous => ({ ...previous, [destination.id]: !open }))} className="w-full flex items-center gap-3 p-3 text-left"><span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: T.violet, color: "white" }}>{index + 1}</span><span style={{ flex: 1 }}><span className="block text-sm font-semibold" style={{ color: T.text }}>{destination.label || "Unnamed destination"}</span><span className="block text-xs" style={{ color: T.muted }}>{distance ? `~${distance} km from previous stop` : "Map distance pending"}</span></span><ChevronRight size={15} style={{ color: T.muted, transform: open ? "rotate(90deg)" : "none" }} /></button>{open && <div className="px-3 pb-3 space-y-2"><div className="text-xs" style={{ color: T.muted }}>{destination.stateCountry || destination.location || "Map location not specified"} · {destination.date || trip.startDate || "No date"}</div><JourneySnapshots trip={trip} updateTrip={updateTrip} destinationId={destination.id} label="Snapshot" /></div>}</div>; })}</div>;
}

function JourneyOverview({ rides, totalDistance, vehicleName, onOpenLogbook, onOpenMemories }) {
  const latest = rides[0];
  const mainPhoto = latest?.mainPhotos?.[0]?.photo || latest?.photoUrl;
  return <div className="grid md:grid-cols-2 gap-4"><button onClick={onOpenLogbook} className="text-left"><Panel style={{ padding: 18, height: "100%" }}><Eyebrow icon={BookOpen}>Journey Logbook</Eyebrow><div className="mt-2" style={{ fontFamily: "Fraunces, serif", fontSize: 22, color: T.text }}>{latest?.title || "Your journeys"}</div><div className="text-sm mt-1" style={{ color: T.muted }}>{latest ? `${latest.startLocation || "Start"} → ${latest.destination || "Destination"}` : "Add a ride to begin"}</div><div className="grid grid-cols-2 gap-3 mt-4 text-xs"><div><span style={{ color: T.muted }}>Rides</span><div style={{ color: T.text }}>{rides.length}</div></div><div><span style={{ color: T.muted }}>Distance</span><div style={{ color: T.text }}>{totalDistance} km</div></div><div><span style={{ color: T.muted }}>Vehicle</span><div style={{ color: T.text }}>{latest ? vehicleName(latest.vehicleId) : "-"}</div></div><div><span style={{ color: T.muted }}>Stops</span><div style={{ color: T.text }}>{latest?.destinations?.length || 0}</div></div></div></Panel></button><button onClick={onOpenMemories} className="text-left"><Panel style={{ padding: 0, overflow: "hidden", height: "100%" }}>{mainPhoto ? <img src={mainPhoto} alt="Journey memories" className="w-full h-40 object-cover" /> : <div className="h-40 flex items-center justify-center" style={{ background: T.surface, color: T.violet }}><Camera size={24} /></div>}<div className="p-4"><Eyebrow icon={Camera}>Journey Memories</Eyebrow><div className="text-sm mt-2" style={{ color: T.text }}>Visual stories from every ride and destination.</div></div></Panel></button></div>;
}

function JourneyMemoryStory({ rides, updateTrip, onEditRide }) {
  const [indexes, setIndexes] = useState({});
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setIndexes(previous => {
      const next = { ...previous };
      rides.forEach(ride => {
        const count = (ride.mainPhotos?.length || (ride.photoUrl ? 1 : 0)) + (ride.snapshots || []).length;
        if (count > 1) next[ride.id] = ((previous[ride.id] || 0) + 1) % count;
      });
      return next;
    }), 2000);
    return () => clearInterval(timer);
  }, [playing, rides]);
  return <div className="space-y-5">{rides.map(ride => { const destinations = ride.destinations || []; const main = Array.isArray(ride.mainPhotos) ? ride.mainPhotos : (ride.photoUrl ? [{ id: "legacy-main", photo: ride.photoUrl, destinationId: destinations[0]?.id }] : []); const media = [...main.map(photo => ({ ...photo, main: true })), ...(ride.snapshots || []).map(snapshot => ({ ...snapshot, main: false }))]; const index = Math.min(indexes[ride.id] || 0, Math.max(media.length - 1, 0)); const current = media[index]; const currentDestination = destinations.find(destination => destination.id === current?.destinationId) || destinations[0]; const move = direction => setIndexes(previous => ({ ...previous, [ride.id]: media.length ? (index + direction + media.length) % media.length : 0 })); return <Panel key={ride.id} style={{ padding: 0, overflow: "hidden" }}><div className="p-4 pb-2"><div className="flex items-start justify-between gap-3"><div><div className="text-xs font-semibold uppercase tracking-widest" style={{ color: T.violet }}>{ride.title}</div><div className="text-xs mt-1" style={{ color: T.muted }}>{ride.startDate || ride.createdAt} · {ride.destination || "Journey"}</div></div><IconBtn title="Edit ride" onClick={() => onEditRide(ride)}><Edit3 size={14} /></IconBtn></div></div>{current ? <div className="relative"><img src={current.photo} alt={ride.title} className="w-full max-h-[28rem] object-cover" />{media.length > 1 && <><button onClick={() => move(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronLeft size={16} /></button><button onClick={() => move(1)} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronRight size={16} /></button></>}</div> : <div className="h-32 flex items-center justify-center" style={{ background: T.surface, color: T.muted }}><Camera size={22} /></div>}<div className="p-4 space-y-3">{currentDestination && <div className="text-xs font-semibold" style={{ color: T.violet }}><MapPin size={12} /> {currentDestination.label}</div>}{destinations.length > 0 ? destinations.map(destination => <div key={destination.id} className="border-t pt-3" style={{ borderColor: T.line }}><div className="text-xs font-semibold" style={{ color: T.violet }}><MapPin size={12} /> {destination.label}</div>{destination.caption && <div className="text-sm mt-1" style={{ color: T.text }}>{destination.caption}</div>}</div>) : <div className="text-xs" style={{ color: T.muted }}>{ride.route || ride.destination}</div>}{current?.location && <div className="text-xs" style={{ color: T.muted }}>{current.location}</div>}{current?.caption && <div className="text-sm" style={{ color: T.text }}>{current.caption}</div>}<div className="text-xs" style={{ color: T.muted }}>{media.length ? `${index + 1} / ${media.length}` : "No photos yet"}</div>{ride.notes && <div className="text-sm" style={{ color: T.text }}>{ride.notes}</div>}</div></Panel>; })}</div>;
}

function JourneyMemorySlideshow({ rides, onEditRide }) {
  const [indexes, setIndexes] = useState({});
  const [playing, setPlaying] = useState(true);
  const mediaFor = ride => [...(ride.mainPhotos || (ride.photoUrl ? [{ id: "legacy-main", photo: ride.photoUrl }] : [])), ...(ride.snapshots || [])];
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setIndexes(previous => Object.fromEntries(rides.map(ride => { const media = mediaFor(ride); return [ride.id, media.length > 1 ? ((previous[ride.id] || 0) + 1) % media.length : 0]; }))), 2000);
    return () => clearInterval(timer);
  }, [playing, rides]);
  return <div className="space-y-5">{rides.map(ride => { const media = mediaFor(ride); const index = Math.min(indexes[ride.id] || 0, Math.max(media.length - 1, 0)); const current = media[index]; const move = direction => { setPlaying(false); setIndexes(previous => ({ ...previous, [ride.id]: media.length ? (index + direction + media.length) % media.length : 0 })); }; return <Panel key={ride.id} style={{ padding: 0, overflow: "hidden" }}><div className="p-4 flex items-start justify-between"><div><Eyebrow color={T.violet}>{ride.title}</Eyebrow><div className="text-xs" style={{ color: T.muted }}>{ride.startDate || ride.createdAt} · {ride.destination || "Journey"}</div></div><IconBtn title="Edit ride" onClick={() => onEditRide(ride)}><Edit3 size={14} /></IconBtn></div><div className="relative">{current ? <img src={current.photo} alt={ride.title} className="w-full max-h-[28rem] object-cover" /> : <div className="h-48 flex items-center justify-center" style={{ background: T.surface, color: T.muted }}><Camera size={24} /></div>}{media.length > 1 && <><button onClick={() => move(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronLeft size={16} /></button><button onClick={() => move(1)} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronRight size={16} /></button></>}</div><div className="p-4 space-y-2"><div className="flex items-center justify-between"><button onClick={() => setPlaying(previous => !previous)} className="text-xs font-semibold" style={{ color: T.violet }}>{playing ? "Pause slideshow" : "Play slideshow"}</button><span className="text-xs" style={{ color: T.muted }}>{media.length ? `${index + 1} / ${media.length}` : "No photos"}</span></div><div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "thin" }}>{media.map((photo, photoIndex) => <button key={photo.id} onClick={() => { setPlaying(false); setIndexes(previous => ({ ...previous, [ride.id]: photoIndex })); }} className="flex-shrink-0 overflow-hidden rounded-lg" style={{ width: 68, height: 68, border: `2px solid ${photoIndex === index ? T.violet : T.line}` }}><img src={photo.photo} alt={`${ride.title} ${photoIndex + 1}`} className="w-full h-full object-cover" /></button>)}</div>{ride.destinations?.length > 0 && <div className="text-xs font-semibold" style={{ color: T.violet }}><MapPin size={12} /> {ride.destinations[index % ride.destinations.length].label}</div>}{ride.notes && <div className="text-sm" style={{ color: T.text }}>{ride.notes}</div>}</div></Panel>; })}</div>;
}

/* function OverallJourneySlideshow({ ride, onEditRide }) {
  const source = ride.mainPhotos || (ride.photoUrl ? [{ id: "legacy-main", photo: ride.photoUrl }] : []);
  const photos = [...source, ...(ride.snapshots || []).filter(snapshot => !snapshot.destinationId)].filter((photo, index, list) => list.findIndex(item => item.photo === photo.photo) === index);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [seconds, setSeconds] = useState(10);
  useEffect(() => { if (!playing || photos.length < 2) return undefined; const timer = setInterval(() => setIndex(previous => (previous + 1) % photos.length), seconds * 1000); return () => clearInterval(timer); }, [playing, seconds, photos.length]);
  if (!photos.length) return <Panel style={{ padding: 18 }}><Eyebrow icon={Camera}>Overall Journey Photos</Eyebrow><div className="text-sm mt-2" style={{ color: T.muted }}>Add an untagged snapshot to start the main slideshow.</div></Panel>;
  return <Panel style={{ padding: 0, overflow: "hidden" }}><div className="relative"><img src={photos[index % photos.length].photo} alt={ride.title} className="w-full max-h-[28rem] object-cover" />{photos.length > 1 && <><button onClick={() => { setPlaying(false); setIndex(previous => (previous - 1 + photos.length) % photos.length); }} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronLeft size={16} /></button><button onClick={() => { setPlaying(false); setIndex(previous => (previous + 1) % photos.length); }} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronRight size={16} /></button>}</div><div className="p-3 flex items-center justify-between gap-3"><Eyebrow icon={Camera}>{ride.title} · Overall Journey</Eyebrow><div className="flex items-center gap-2"><Select value={seconds} onChange={e => setSeconds(Number(e.target.value))} style={{ width: 92 }}><option value={10}>10 sec</option><option value={5}>5 sec</option></Select><button onClick={() => setPlaying(previous => !previous)} className="text-xs font-semibold" style={{ color: T.violet }}>{playing ? "Pause" : "Play"}</button></div></div></Panel>;
}

} */

function OverallJourneySlideshow({ ride, onEditRide }) {
  const photos = [...(ride.mainPhotos || (ride.photoUrl ? [{ id: "legacy-main", photo: ride.photoUrl }] : [])), ...(ride.snapshots || []).filter(snapshot => !snapshot.destinationId)];
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [seconds, setSeconds] = useState(10);
  useEffect(() => {
    if (!playing || photos.length < 2) return undefined;
    const timer = setInterval(() => setIndex(previous => (previous + 1) % photos.length), seconds * 1000);
    return () => clearInterval(timer);
  }, [playing, seconds, photos.length]);
  if (!photos.length) return <Panel style={{ padding: 18 }}><Eyebrow icon={Camera}>Overall Journey Photos</Eyebrow><div className="text-sm mt-2" style={{ color: T.muted }}>No overall photos yet.</div></Panel>;
  const move = direction => { setPlaying(false); setIndex(previous => (previous + direction + photos.length) % photos.length); };
  return <Panel style={{ padding: 0, overflow: "hidden" }}><div className="relative"><img src={photos[index].photo} alt={ride.title} className="w-full max-h-[28rem] object-cover" />{photos.length > 1 && <><button onClick={() => move(-1)} className="absolute left-2 top-1/2 w-8 h-8 rounded-full" style={{ background: "rgba(0,0,0,.55)", color: "white" }}><ChevronLeft size={16} /></button><button onClick={() => move(1)} className="absolute right-2 top-1/2 w-8 h-8 rounded-full" style={{ background: "rgba(0,0,0,.55)", color: "white" }}><ChevronRight size={16} /></button></>}</div><div className="p-3 flex items-center justify-between"><Eyebrow icon={Camera}>{ride.title}</Eyebrow><div className="flex items-center gap-2"><Select value={seconds} onChange={event => setSeconds(Number(event.target.value))} style={{ width: 86 }}><option value={10}>10 sec</option><option value={5}>5 sec</option></Select><button onClick={() => setPlaying(previous => !previous)} className="text-xs font-semibold" style={{ color: T.violet }}>{playing ? "Pause" : "Play"}</button></div></div></Panel>;
}

/* function DestinationMemoryChapter({ ride, destination }) {
  const photos = (ride.snapshots || []).filter(snapshot => snapshot.destinationId === destination.id).filter((photo, index, list) => list.findIndex(item => item.photo === photo.photo) === index);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [seconds, setSeconds] = useState(5);
  useEffect(() => { if (!playing || photos.length < 2) return undefined; const timer = setInterval(() => setIndex(previous => (previous + 1) % photos.length), seconds * 1000); return () => clearInterval(timer); }, [playing, seconds, photos.length]);
  return <div className="border-t pt-4" style={{ borderColor: T.line }}><div className="flex items-center justify-between gap-3"><div><div className="text-sm font-semibold" style={{ color: T.violet }}><MapPin size={13} /> {destination.label}</div><div className="text-xs" style={{ color: T.muted }}>{destination.distance ? `~${destination.distance} km` : ""} {destination.date || ride.startDate || ""}</div></div>{photos.length > 1 && <Select value={seconds} onChange={e => setSeconds(Number(e.target.value))} style={{ width: 86 }}><option value={5}>5 sec</option><option value={10}>10 sec</option></Select>}</div>{photos.length ? <><div className="relative mt-2"><img src={photos[index % photos.length].photo} alt={destination.label} className="w-full max-h-64 object-cover rounded-lg" />{photos.length > 1 && <><button onClick={() => { setPlaying(false); setIndex(previous => (previous - 1 + photos.length) % photos.length); }} className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronLeft size={14} /></button><button onClick={() => { setPlaying(false); setIndex(previous => (previous + 1) % photos.length); }} className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full" style={{ background: "rgba(0,0,0,0.55)", color: "white" }}><ChevronRight size={14} /></button>}</div><div className="flex gap-2 overflow-x-auto py-2">{photos.map((photo, photoIndex) => <button key={photo.id} onClick={() => { setPlaying(false); setIndex(photoIndex); }} className="flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden" style={{ border: `2px solid ${photoIndex === index ? T.violet : T.line}` }}><img src={photo.photo} alt="" className="w-full h-full object-cover" /></button>)}</div><div className="flex items-center justify-between"><span className="text-xs" style={{ color: T.muted }}>{photos[index]?.caption || ""}</span><button onClick={() => setPlaying(previous => !previous)} className="text-xs font-semibold" style={{ color: T.violet }}>{playing ? "Pause" : "Play"}</button></div></> : <div className="text-xs mt-2" style={{ color: T.muted }}>No destination photos yet.</div>}</div>;
}

} */

function DestinationMemoryChapter({ ride, destination }) {
  const photos = (ride.snapshots || []).filter(snapshot => snapshot.destinationId === destination.id);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [seconds, setSeconds] = useState(5);
  useEffect(() => {
    if (!playing || photos.length < 2) return undefined;
    const timer = setInterval(() => setIndex(previous => (previous + 1) % photos.length), seconds * 1000);
    return () => clearInterval(timer);
  }, [playing, seconds, photos.length]);
  const move = direction => { setPlaying(false); setIndex(previous => (previous + direction + photos.length) % photos.length); };
  return <div className="border-t pt-4" style={{ borderColor: T.line }}><div className="flex items-center justify-between"><div className="text-sm font-semibold" style={{ color: T.violet }}><MapPin size={13} /> {destination.label}</div>{photos.length > 1 && <Select value={seconds} onChange={event => setSeconds(Number(event.target.value))} style={{ width: 82 }}><option value={5}>5 sec</option><option value={10}>10 sec</option></Select>}</div>{photos.length ? <><div className="relative mt-2"><img src={photos[index].photo} alt={destination.label} className="w-full max-h-64 object-cover rounded-lg" />{photos.length > 1 && <><button onClick={() => move(-1)} className="absolute left-2 top-1/2 w-7 h-7 rounded-full" style={{ background: "rgba(0,0,0,.55)", color: "white" }}><ChevronLeft size={14} /></button><button onClick={() => move(1)} className="absolute right-2 top-1/2 w-7 h-7 rounded-full" style={{ background: "rgba(0,0,0,.55)", color: "white" }}><ChevronRight size={14} /></button></>}</div><div className="flex gap-2 overflow-x-auto py-2">{photos.map((photo, photoIndex) => <button key={photo.id} onClick={() => { setPlaying(false); setIndex(photoIndex); }} className="flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden" style={{ border: `2px solid ${photoIndex === index ? T.violet : T.line}` }}><img src={photo.photo} alt="" className="w-full h-full object-cover" /></button>)}</div><div className="flex items-center justify-between"><span className="text-xs" style={{ color: T.muted }}>{photos[index].caption || ""}</span><button onClick={() => setPlaying(previous => !previous)} className="text-xs font-semibold" style={{ color: T.violet }}>{playing ? "Pause" : "Play"}</button></div></> : <div className="text-xs mt-2" style={{ color: T.muted }}>No destination photos yet.</div>}</div>;
}

function JourneyVisualMemories({ rides, onEditRide }) {
  return <div className="space-y-5">{rides.map(ride => <Panel key={ride.id} style={{ padding: 0, overflow: "hidden" }}><div className="p-4 flex items-start justify-between"><div><Eyebrow color={T.violet}>{ride.title}</Eyebrow><div className="text-xs" style={{ color: T.muted }}>{ride.startDate || ride.createdAt} · {ride.destination || "Journey"}</div></div><IconBtn title="Edit ride" onClick={() => onEditRide(ride)}><Edit3 size={14} /></IconBtn></div><OverallJourneySlideshow ride={ride} onEditRide={onEditRide} /><div className="p-4 space-y-4">{(ride.destinations || []).map(destination => <DestinationMemoryChapter key={destination.id} ride={ride} destination={destination} />)}{ride.notes && <div className="text-sm" style={{ color: T.text }}>{ride.notes}</div>}</div></Panel>)}</div>;
}

/* ================= DIGITAL MEMORIES module ================= */





