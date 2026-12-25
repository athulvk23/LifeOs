import React, { useState, useEffect, useMemo } from "react"; import { uid, todayStr, fmtDate, fmtMoney, fmtTime12, daysAgoArr, TRANSACTION_CATEGORIES, MEMORY_CATEGORIES, MOODS, PRESET_FOODS, LEARNING_CATEGORIES, goalCountdown, nowTimeStr } from "../../shared/appSupport"; import { normalizeNutritionEntry, normalizeLearningItem, normalizeTransaction } from "../../shared/models/lifeosData"; import { T, GRAD, gradId, glow, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal, Ring } from "../../shared/ui/primitives";
import * as Icons from "lucide-react"; const { Plus, X, Trash2, Edit3, Archive, ArchiveRestore, Star, GripVertical, Download, Upload, Settings2, RotateCcw, Cloud, CloudRain, CloudSnow, Sun, MapPin, Check, Search, Calendar, Cake, Gift, Phone, Users, Lock, AlertTriangle, Utensils, Coffee, Cookie, Droplet, Timer, Play, Pause, Circle, CheckCircle2, BookOpen, GraduationCap, Flame, Target, Wallet, Dumbbell, Award, Link2, Tag, AlignLeft, ListChecks, Paperclip, SlidersHorizontal, Hourglass, Trophy, Ruler, Heart, Lightbulb, Percent, Bike, Car, Camera, Video, Plane, Send, Navigation, Route, Bell, BellRing, BellOff, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, Filter, Repeat, Minus, MoreHorizontal } = Icons;
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, ReferenceLine } from "recharts";
export function MemoriesModule({ memories, setMemories, onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [view, setView] = useState("timeline");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState("all");
  const [dateRangeStart, setDateRangeStart] = useState("");
  const [dateRangeEnd, setDateRangeEnd] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayStr());
  const [location, setLocation] = useState("");
  const [mood, setMood] = useState("😊");
  const [category, setCategory] = useState("everyday");
  const [people, setPeople] = useState("");
  const [tags, setTags] = useState("");
  const [photo, setPhoto] = useState("");

  const addMemory = () => {
    if (!title.trim() || !description.trim()) return;
    setMemories([{
      id: uid(),
      title: title.trim(),
      description: description.trim(),
      date,
      location: location.trim(),
      mood,
      category,
      people: people.split(",").map(p => p.trim()).filter(Boolean),
      tags: tags.split(",").map(t => t.trim()).filter(Boolean),
      photo,
      createdAt: todayStr(),
      favorite: false,
    }, ...memories]);
    setTitle(""); setDescription(""); setDate(todayStr()); setLocation(""); setMood("😊"); setCategory("everyday"); setPeople(""); setTags(""); setPhoto(""); setShowAdd(false);
  };

  const removeMemory = (id) => {
    const memory = memories.find(item => item.id === id);
    if (!memory || !window.confirm(`Delete "${memory.title}"?`)) return;
    setMemories(memories.filter(m => m.id !== id));
    onDelete?.(memory);
  };
  const toggleFavorite = (id) => setMemories(memories.map(m => m.id === id ? { ...m, favorite: !m.favorite } : m));

  const filtered = memories.filter(m => {
    let matches = true;
    
    // Category filter
    if (categoryFilter !== "all" && m.category !== categoryFilter) matches = false;
    
    // Mood filter
    if (moodFilter !== "all" && m.mood !== moodFilter) matches = false;
    
    // Search query (title, location, people, tags)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const inTitle = m.title.toLowerCase().includes(q);
      const inLocation = m.location?.toLowerCase().includes(q);
      const inPeople = m.people?.some(p => p.toLowerCase().includes(q));
      const inTags = m.tags?.some(t => t.toLowerCase().includes(q));
      const inDesc = m.description?.toLowerCase().includes(q);
      matches = matches && (inTitle || inLocation || inPeople || inTags || inDesc);
    }
    
    // Date range filter
    if (dateRangeStart && m.date < dateRangeStart) matches = false;
    if (dateRangeEnd && m.date > dateRangeEnd) matches = false;
    
    return matches;
  });
  const sorted = filtered.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  const categoryCounts = {};
  MEMORY_CATEGORIES.forEach(c => {
    categoryCounts[c.id] = memories.filter(m => m.category === c.id).length;
  });
  
  const memoryStats = {
    total: memories.length,
    thisYear: memories.filter(m => m.date.startsWith(new Date().getFullYear())).length,
    favorites: memories.filter(m => m.favorite).length,
    locations: new Set(memories.map(m => m.location).filter(Boolean)).size,
  };

  const readPhotoFile = (event) => {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result);
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Eyebrow color={T.violet}>Life Moments</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Digital Memories</h2>
        </div>
        <PrimaryBtn color={T.violet} onClick={() => setShowAdd(true)}><Plus size={16} /> Capture moment</PrimaryBtn>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Panel style={{ padding: 16 }}>
          <Eyebrow>Total memories</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.text }}>{memoryStats.total}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.teal}>This year</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.teal }}>{memoryStats.thisYear}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.coral}>Favorites</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.coral }}>{memoryStats.favorites}</div>
        </Panel>
        <Panel style={{ padding: 16 }}>
          <Eyebrow color={T.brass}>Places</Eyebrow>
          <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 22, color: T.brass }}>{memoryStats.locations}</div>
        </Panel>
      </div>

      <div className="space-y-3 mb-4">
        <Input placeholder="Search memories by title, location, people..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        <div className="flex gap-2 flex-wrap">
          <Select value={moodFilter} onChange={e => setMoodFilter(e.target.value)} style={{ flex: 1, minWidth: 140 }}>
            <option value="all">All moods</option>
            <option value="😊">😊 Happy</option>
            <option value="😢">😢 Sad</option>
            <option value="😍">😍 Love</option>
            <option value="😂">😂 Funny</option>
            <option value="🤔">🤔 Thoughtful</option>
          </Select>
          <Input type="date" value={dateRangeStart} onChange={e => setDateRangeStart(e.target.value)} placeholder="From" style={{ flex: 1, minWidth: 140 }} />
          <Input type="date" value={dateRangeEnd} onChange={e => setDateRangeEnd(e.target.value)} placeholder="To" style={{ flex: 1, minWidth: 140 }} />
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[{ id: "timeline", label: "Timeline" }, { id: "gallery", label: "Gallery" }].map(v => (
          <button key={v.id} onClick={() => setView(v.id)} className="px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: view === v.id ? T.violet + "22" : T.surface2, color: view === v.id ? T.violet : T.muted, border: `1px solid ${view === v.id ? T.violet : T.line}` }}>
            {v.label}
          </button>
        ))}
      </div>

      <div className="flex gap-2 flex-wrap">
        {[{ id: "all", label: "All" }, ...MEMORY_CATEGORIES].map(c => (
          <button key={c.id} onClick={() => setCategoryFilter(c.id)} className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: categoryFilter === c.id ? T.violet + "22" : T.surface2, color: categoryFilter === c.id ? T.violet : T.muted, border: `1px solid ${categoryFilter === c.id ? T.violet : T.line}` }}>
            {c.id === "all" ? "All memories" : `${c.emoji} ${c.label} (${categoryCounts[c.id]})`}
          </button>
        ))}
      </div>

      {view === "timeline" && (
        <div className="space-y-4">
          {sorted.length === 0 ? (
            <Panel style={{ padding: 18 }}>
              <div style={{ color: T.muted, textAlign: "center" }}>No memories yet. Capture a moment worth remembering.</div>
            </Panel>
          ) : (
            sorted.map(memory => (
              <Panel key={memory.id} style={{ padding: 16 }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span style={{ fontSize: 20 }}>{MEMORY_CATEGORIES.find(c => c.id === memory.category)?.emoji || "📸"}</span>
                      <div>
                        <div style={{ fontFamily: "Fraunces, serif", fontSize: 18, color: T.text }}>{memory.title}</div>
                        <div style={{ color: T.muted, fontSize: 12 }}>{fmtDate(memory.date)}</div>
                      </div>
                    </div>
                    <p style={{ color: T.text, fontSize: 14, marginTop: 8, lineHeight: 1.5 }}>{memory.description}</p>
                    {memory.location && <div style={{ color: T.muted, fontSize: 12, marginTop: 6 }}>📍 {memory.location}</div>}
                    {memory.people.length > 0 && <div style={{ color: T.muted, fontSize: 12, marginTop: 4 }}>👥 {memory.people.join(", ")}</div>}
                    {memory.tags.length > 0 && (
                      <div className="flex gap-1 flex-wrap mt-3">
                        {memory.tags.map((tag, i) => (
                          <span key={i} className="text-xs px-2 py-1 rounded-full" style={{ background: T.surface2, color: T.muted }}>{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <IconBtn title="Toggle favorite" onClick={() => toggleFavorite(memory.id)}><Heart size={14} color={memory.favorite ? T.coral : T.muted} fill={memory.favorite ? T.coral : "none"} /></IconBtn>
                    <IconBtn title="Delete memory" danger onClick={() => removeMemory(memory.id)}><Trash2 size={14} /></IconBtn>
                  </div>
                </div>
                {memory.photo && <img src={memory.photo} alt={memory.title} className="w-full rounded-lg mt-3 max-h-80 object-cover" />}
              </Panel>
            ))
          )}
        </div>
      )}

      {view === "gallery" && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {sorted.filter(m => m.photo).length === 0 ? (
            <div className="col-span-full text-center py-10" style={{ color: T.muted }}>No photos in your memories yet.</div>
          ) : (
            sorted.filter(m => m.photo).map(memory => (
              <Panel key={memory.id} style={{ padding: 0, overflow: "hidden", cursor: "pointer" }} hover>
                <div className="relative">
                  <img src={memory.photo} alt={memory.title} className="w-full aspect-square object-cover" />
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, transparent, rgba(14,18,23,0.8))" }} className="flex flex-col justify-end p-3">
                    <div style={{ fontFamily: "Fraunces, serif", fontSize: 14, color: T.text, marginBottom: 4 }}>{memory.title}</div>
                    <div style={{ fontSize: 12, color: T.muted }}>{fmtDate(memory.date)}</div>
                  </div>
                  {memory.favorite && <Heart size={16} color={T.coral} fill={T.coral} style={{ position: "absolute", top: 8, right: 8 }} />}
                </div>
              </Panel>
            ))
          )}
        </div>
      )}

      {showAdd && (
        <Modal title="Capture a memory" onClose={() => setShowAdd(false)}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Memory title</Eyebrow>
              <Input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Beach sunset with friends" />
            </div>
            <div>
              <Eyebrow>Category</Eyebrow>
              <Select value={category} onChange={e => setCategory(e.target.value)}>
                {MEMORY_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
              </Select>
            </div>
            <div>
              <Eyebrow>Date</Eyebrow>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <div>
              <Eyebrow>Mood {mood}</Eyebrow>
              <Input value={mood} onChange={e => setMood(e.target.value)} maxLength="2" placeholder="😊" />
            </div>
            <div>
              <Eyebrow>Story / Description</Eyebrow>
              <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What happened? What made this moment special?" style={{ width: "100%", minHeight: 80, padding: 8, borderRadius: 8, border: `1px solid ${T.line}`, background: T.surface2, color: T.text, fontFamily: "Inter, sans-serif" }} />
            </div>
            <div>
              <Eyebrow>Location (optional)</Eyebrow>
              <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Goa beach" />
            </div>
            <div>
              <Eyebrow>People (optional, comma-separated)</Eyebrow>
              <Input value={people} onChange={e => setPeople(e.target.value)} placeholder="e.g. Alex, Sam, Jordan" />
            </div>
            <div>
              <Eyebrow>Tags (optional, comma-separated)</Eyebrow>
              <Input value={tags} onChange={e => setTags(e.target.value)} placeholder="e.g. adventure, sunset, friends" />
            </div>
            <div>
              <Eyebrow>Photo (optional)</Eyebrow>
              <Input value={photo.startsWith("data:") ? "Photo selected" : ""} placeholder="Upload a photo" disabled />
              <div className="flex gap-2 mt-2">
                <label className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold text-center cursor-pointer" style={{ background: `${T.violet}18`, color: T.violet, border: `1px solid ${T.violet}55` }}>
                  Take snapshot
                  <input type="file" accept="image/*" capture="environment" onChange={readPhotoFile} className="hidden" />
                </label>
                <label className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold text-center cursor-pointer" style={{ background: T.surface2, color: T.muted, border: `1px solid ${T.line}` }}>
                  Choose photo
                  <input type="file" accept="image/*" onChange={readPhotoFile} className="hidden" />
                </label>
              </div>
            </div>
            <PrimaryBtn color={T.violet} onClick={addMemory} style={{ width: "100%", justifyContent: "center" }}>Save memory</PrimaryBtn>
          </div>
        </Modal>
      )}
    </div>
  );
}





