import React, { useState, useEffect, useMemo } from "react"; import { usePersisted } from "../../shared/hooks/usePersisted"; import { uid, todayStr, fmtDate, fmtMoney, fmtTime12, daysAgoArr, TRANSACTION_CATEGORIES, MEMORY_CATEGORIES, MOODS, PRESET_FOODS, LEARNING_CATEGORIES, goalCountdown, nowTimeStr } from "../../shared/appSupport"; import { normalizeNutritionEntry, normalizeLearningItem, normalizeTransaction } from "../../shared/models/lifeosData"; import { T, GRAD, gradId, glow, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal, Ring } from "../../shared/ui/primitives";
import * as Icons from "lucide-react"; const { Plus, X, Trash2, Edit3, Archive, ArchiveRestore, Star, GripVertical, Download, Upload, Settings2, RotateCcw, Cloud, CloudRain, CloudSnow, Sun, MapPin, Check, Search, Calendar, Cake, Gift, Phone, Users, Lock, AlertTriangle, Utensils, Coffee, Cookie, Droplet, Timer, Play, Pause, Circle, CheckCircle2, BookOpen, GraduationCap, Flame, Target, Wallet, Dumbbell, Award, Link2, Tag, AlignLeft, ListChecks, Paperclip, SlidersHorizontal, Hourglass, Trophy, Ruler, Heart, Lightbulb, Percent, Bike, Car, Camera, Video, Plane, Send, Navigation, Route, Bell, BellRing, BellOff, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, Filter, Repeat, Minus, MoreHorizontal } = Icons;
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, ReferenceLine } from "recharts";
export function UnifiedNutritionModule({ waterIntake, setWaterIntake, macroLog, setMacroLog, vitals, setVitals, workouts, availableGoals = [], onDelete }) {
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [selectedMeal, setSelectedMeal] = useState("breakfast");
  const [showAddFood, setShowAddFood] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAddPreset, setShowAddPreset] = useState(false);
  const [editingPresetId, setEditingPresetId] = useState(null);
  const [foodName, setFoodName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fats, setFats] = useState("");
  const [goalId, setGoalId] = useState("");
  const [presetName, setPresetName] = useState("");
  const [presetCal, setPresetCal] = useState("");
  const [presetProt, setPresetProt] = useState("");
  const [presetCarbs, setPresetCarbs] = useState("");
  const [presetFats, setPresetFats] = useState("");
  const [customPresets, setCustomPresets, cpLoaded] = usePersisted("lifeos:customPresets", []);
  const [goalCal, setGoalCal] = useState(vitals?.caloriesGoal || 2000);
  const [goalProt, setGoalProt] = useState(vitals?.proteinGoal || 150);
  const [goalCarbs, setGoalCarbs] = useState(vitals?.carbsGoal || 250);
  const [goalFats, setGoalFats] = useState(vitals?.fatsGoal || 70);
  const [goalWater, setGoalWater] = useState(vitals?.waterGoal || 2500);

  useEffect(() => {
    if (!vitals) return;
    setGoalCal(vitals.caloriesGoal || 2000);
    setGoalProt(vitals.proteinGoal || 150);
    setGoalCarbs(vitals.carbsGoal || 250);
    setGoalFats(vitals.fatsGoal || 70);
    setGoalWater(vitals.waterGoal || 2500);
  }, [vitals]);

  const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snacks"];
  const MEAL_LABELS = { breakfast: "🌅 Breakfast", lunch: "🍽️ Lunch", dinner: "🌙 Dinner", snacks: "🍿 Snacks" };

  // Water tracking
  const waterGoal = vitals.waterGoal || goalWater;
  const todayWater = waterIntake.find(w => w.date === selectedDate) || { date: selectedDate, ml: 0 };
  const waterPct = Math.min(100, Math.round((todayWater.ml / waterGoal) * 100));

  // Macro tracking
  const dayMeals = useMemo(() => 
    macroLog.filter(m => m.date === selectedDate).sort((a, b) => MEAL_TYPES.indexOf(a.mealType) - MEAL_TYPES.indexOf(b.mealType)),
    [macroLog, selectedDate]
  );

  const totals = useMemo(() => ({
    calories: Math.round(dayMeals.reduce((s, m) => s + (m.calories || 0), 0)),
    protein: Math.round(dayMeals.reduce((s, m) => s + (m.protein || 0), 0)),
    carbs: Math.round(dayMeals.reduce((s, m) => s + (m.carbs || 0), 0)),
    fats: Math.round(dayMeals.reduce((s, m) => s + (m.fats || 0), 0)),
  }), [dayMeals]);

  const goals = {
    calories: goalCal || 2000,
    protein: goalProt || 150,
    carbs: goalCarbs || 250,
    fats: goalFats || 70,
  };

  // Functions
  const addWater = (ml) => {
    const existing = waterIntake.find(w => w.date === selectedDate);
    if (existing) {
      setWaterIntake(waterIntake.map(w => w.date === selectedDate ? { ...w, ml: w.ml + ml } : w));
    } else {
      setWaterIntake([...waterIntake, { date: selectedDate, ml }]);
    }
  };

  const addMeal = () => {
    if (!foodName.trim() || !calories) return;
    setMacroLog([normalizeNutritionEntry({
      id: uid(), date: selectedDate, mealType: selectedMeal,
      name: foodName.trim(), calories: parseFloat(calories),
      protein: parseFloat(protein) || 0, carbs: parseFloat(carbs) || 0, fats: parseFloat(fats) || 0,
      time: nowTimeStr(), goalId,
    }), ...macroLog]);
    setFoodName(""); setCalories(""); setProtein(""); setCarbs(""); setFats(""); setGoalId(""); setShowAddFood(false);
  };

  const addPresetFood = (food) => {
    setMacroLog([normalizeNutritionEntry({
      id: uid(), date: selectedDate, mealType: selectedMeal,
      name: food.name, calories: food.calories,
      protein: food.protein, carbs: food.carbs, fats: food.fats,
      time: nowTimeStr(), goalId: "",
    }), ...macroLog]);
  };

  const clearPresetForm = () => {
    setPresetName("");
    setPresetCal("");
    setPresetProt("");
    setPresetCarbs("");
    setPresetFats("");
    setEditingPresetId(null);
  };

  const openPresetEditor = (preset = null) => {
    if (preset) {
      setEditingPresetId(preset.id);
      setPresetName(preset.name || "");
      setPresetCal(String(preset.calories ?? ""));
      setPresetProt(String(preset.protein ?? ""));
      setPresetCarbs(String(preset.carbs ?? ""));
      setPresetFats(String(preset.fats ?? ""));
    } else {
      clearPresetForm();
    }
    setShowAddPreset(true);
  };

  const saveCustomPreset = () => {
    if (!presetName.trim() || !presetCal) return;
    const presetPayload = {
      id: editingPresetId || uid(),
      name: presetName.trim(),
      calories: parseFloat(presetCal) || 0,
      protein: parseFloat(presetProt) || 0,
      carbs: parseFloat(presetCarbs) || 0,
      fats: parseFloat(presetFats) || 0,
    };

    setCustomPresets(prev => {
      if (editingPresetId) {
        return prev.map(p => p.id === editingPresetId ? presetPayload : p);
      }
      return [presetPayload, ...prev];
    });

    clearPresetForm();
    setShowAddPreset(false);
  };

  const deleteCustomPreset = (id) => {
    if (typeof window !== "undefined" && !window.confirm("Delete this preset?")) return;
    setCustomPresets(customPresets.filter(p => p.id !== id));
  };

  const saveGoals = () => {
    setVitals(prev => ({
      ...prev,
      caloriesGoal: Number(goalCal) || 0,
      proteinGoal: Number(goalProt) || 0,
      carbsGoal: Number(goalCarbs) || 0,
      fatsGoal: Number(goalFats) || 0,
      waterGoal: Number(goalWater) || 0,
    }));
    setShowSettings(false);
  };

  const removeMeal = (id) => {
    if (typeof window !== "undefined" && !window.confirm("Remove this meal entry?")) return;
    const item = macroLog.find(meal => meal.id === id);
    setMacroLog(macroLog.filter(m => m.id !== id));
    onDelete?.(item);
  };
  const getMealItems = (mealType) => dayMeals.filter(m => m.mealType === mealType);

  // Circular progress helper
  const CircleProgress = ({ value, goal, color, label }) => {
    const safeGoal = goal > 0 ? goal : 1;
    const pct = Math.min(100, Math.round((value / safeGoal) * 100));
    const circumference = 2 * Math.PI * 52;
    const offset = circumference - (pct / 100) * circumference;
    const gradientId = gradId(color);
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        <div style={{ position: "relative", width: 120, height: 120 }}>
          <svg style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
            <defs>
              <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={GRAD[color][0]} />
                <stop offset="100%" stopColor={GRAD[color][1]} />
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="52" fill="none" stroke={T.line} strokeWidth="8" />
            <circle cx="60" cy="60" r="52" fill="none" stroke={`url(#${gradientId})`} strokeWidth="8" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" style={{ transition: "stroke-dashoffset 0.3s ease", filter: `drop-shadow(0 0 12px ${color}66)` }} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontSize: 18, fontWeight: "bold", color }}>{pct}%</div>
            <div style={{ fontSize: 10, color: T.muted }}>{Math.round(value)}/{Math.round(goal)}</div>
          </div>
        </div>
        <div style={{ fontSize: 11, fontWeight: 600, textAlign: "center", color: T.text }}>{label}</div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Eyebrow color={T.gold}>Total Wellness</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Nutrition</h2>
        </div>
        <button onClick={() => setShowSettings(true)} className="p-2 rounded" style={{ background: T.surface2, color: T.gold, cursor: "pointer" }}>
          <Settings2 size={18} />
        </button>
      </div>

      {/* Date selector */}
      <div className="flex gap-2 items-center">
        <button onClick={() => setSelectedDate(shiftDateStr(selectedDate, -1))} className="p-2 rounded" style={{ background: T.surface2 }}>
          <ChevronLeft size={16} />
        </button>
        <Input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} style={{ flex: 1 }} />
        <button onClick={() => setSelectedDate(shiftDateStr(selectedDate, 1))} className="p-2 rounded" style={{ background: T.surface2 }}>
          <ChevronRight size={16} />
        </button>
      </div>

      {/* ===== CIRCULAR PROGRESS VISUALIZATION ===== */}
      <Panel style={{ padding: 20, background: `${T.gold}08` }}>
        <Eyebrow>Today's Progress</Eyebrow>
        <div className="grid grid-cols-3 gap-4 mt-4">
          <CircleProgress value={totals.calories} goal={goals.calories} color={T.gold} label="Calories" />
          <CircleProgress value={totals.protein} goal={goals.protein} color={T.coral} label="Protein (g)" />
          <CircleProgress value={totals.carbs} goal={goals.carbs} color={T.teal} label="Carbs (g)" />
        </div>
        <div className="grid grid-cols-3 gap-4 mt-6">
          <CircleProgress value={totals.fats} goal={goals.fats} color={T.brass} label="Fats (g)" />
          <CircleProgress value={todayWater.ml} goal={waterGoal} color={T.sky} label="Water (ml)" />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontSize: 32, fontWeight: "bold", color: T.gold }}>{Math.round((totals.calories / goals.calories + totals.protein / goals.protein + totals.carbs / goals.carbs + totals.fats / goals.fats + todayWater.ml / waterGoal) / 5 * 100)}%</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: T.muted, marginTop: 8 }}>Overall</div>
          </div>
        </div>
      </Panel>

      {/* ===== WATER QUICK ADD ===== */}
      <Panel style={{ padding: 12, background: `${T.sky}11` }}>
        <Eyebrow color={T.sky}>💧 Hydration</Eyebrow>
        <div className="grid grid-cols-4 gap-2 mt-3">
          <button onClick={() => addWater(250)} className="py-2 rounded text-xs font-semibold" style={{ background: T.surface2, color: T.sky }}>+250ml</button>
          <button onClick={() => addWater(500)} className="py-2 rounded text-xs font-semibold" style={{ background: T.surface2, color: T.sky }}>+500ml</button>
          <button onClick={() => addWater(750)} className="py-2 rounded text-xs font-semibold" style={{ background: T.surface2, color: T.sky }}>+750ml</button>
          <button onClick={() => addWater(1000)} className="py-2 rounded text-xs font-semibold" style={{ background: T.surface2, color: T.sky }}>+1L</button>
        </div>
      </Panel>

      {/* ===== MACROS SECTION ===== */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Eyebrow color={T.gold}>🍽️ Daily Macros</Eyebrow>
          <PrimaryBtn color={T.gold} size="sm" onClick={() => setShowAddFood(true)}><Plus size={14} /> Food</PrimaryBtn>
        </div>

        {/* Preset Foods - Quick Add */}
        <Panel style={{ padding: 12 }}>
          <div className="flex items-center justify-between mb-3">
            <div style={{ fontSize: 12, fontWeight: 600, color: T.muted }}>Quick add preset foods</div>
            <button onClick={() => openPresetEditor()} style={{ fontSize: 12, color: T.gold, cursor: "pointer" }}>+ Add</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[...PRESET_FOODS, ...customPresets].map((food, i) => (
              <div key={food.id || `${food.name}-${i}`}>
                <button onClick={() => addPresetFood(food)} className="w-full p-2 rounded text-xs text-left" style={{ background: T.surface2, color: T.text, border: `1px solid ${T.line}`, cursor: "pointer" }}>
                  <div style={{ fontWeight: 600 }}>{food.name}</div>
                  <div style={{ fontSize: 10, color: T.muted }}>{food.calories}cal • {food.protein}P • {food.carbs}C</div>
                </button>
                {customPresets.some(p => p.id === food.id) && (
                  <div className="flex items-center gap-2 mt-1">
                    <button onClick={() => openPresetEditor(food)} style={{ fontSize: 10, color: T.teal, cursor: "pointer" }}>Edit</button>
                    <button onClick={() => deleteCustomPreset(food.id)} style={{ fontSize: 10, color: T.coral, cursor: "pointer" }}>Delete</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Panel>

        {/* Meals by Type */}
        {MEAL_TYPES.map(mealType => {
          const mealItems = getMealItems(mealType);
          const mealTotal = {
            calories: mealItems.reduce((s, m) => s + (m.calories || 0), 0),
            protein: mealItems.reduce((s, m) => s + (m.protein || 0), 0),
            carbs: mealItems.reduce((s, m) => s + (m.carbs || 0), 0),
            fats: mealItems.reduce((s, m) => s + (m.fats || 0), 0),
          };
          return (
            <Panel key={mealType} style={{ padding: 0 }}>
              <div className="px-4 py-2" style={{ borderBottom: `1px solid ${T.line}`, background: T.surface2 }}>
                <div className="flex items-center justify-between">
                  <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{MEAL_LABELS[mealType]}</div>
                  <div style={{ fontSize: 11, color: T.muted }}>
                    {mealTotal.calories}cal
                  </div>
                </div>
              </div>
              <div>
                {mealItems.length === 0 ? (
                  <div className="px-4 py-2" style={{ color: T.muted, fontSize: 12 }}>No foods logged</div>
                ) : (
                  mealItems.map(item => (
                    <div key={item.id} className="flex items-center justify-between px-4 py-2" style={{ borderBottom: `1px solid ${T.line}`, fontSize: 12 }}>
                      <div>
                        <div style={{ color: T.text, fontWeight: 500 }}>{item.name || item.foodName || "Meal"}</div>
                        <div style={{ color: T.muted, fontSize: 11 }}>
                          {Math.round(item.calories)}cal • {Math.round(item.protein)}P • {Math.round(item.carbs)}C • {Math.round(item.fats)}F
                        </div>
                      </div>
                      <IconBtn title="Delete" danger onClick={() => removeMeal(item.id)}><Trash2 size={13} /></IconBtn>
                    </div>
                  ))
                )}
              </div>
            </Panel>
          );
        })}
      </div>

      {/* Add Food Modal */}
      {showAddFood && (
        <Modal title="Add food" onClose={() => setShowAddFood(false)}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Meal type</Eyebrow>
              <Select value={selectedMeal} onChange={e => setSelectedMeal(e.target.value)}>
                {MEAL_TYPES.map(mt => <option key={mt} value={mt}>{MEAL_LABELS[mt]}</option>)}
              </Select>
            </div>
            <div>
              <Eyebrow>Food name</Eyebrow>
              <Input autoFocus value={foodName} onChange={e => setFoodName(e.target.value)} placeholder="e.g. Chicken breast" />
            </div>
            {availableGoals.length > 0 && <div><Eyebrow>Goal (optional)</Eyebrow><Select value={goalId} onChange={e => setGoalId(e.target.value)}><option value="">No linked goal</option>{availableGoals.filter(goal => !goal.archived).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</Select></div>}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Eyebrow>Calories</Eyebrow>
                <Input type="number" value={calories} onChange={e => setCalories(e.target.value)} placeholder="0" />
              </div>
              <div>
                <Eyebrow>Protein (g)</Eyebrow>
                <Input type="number" value={protein} onChange={e => setProtein(e.target.value)} placeholder="0" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Eyebrow>Carbs (g)</Eyebrow>
                <Input type="number" value={carbs} onChange={e => setCarbs(e.target.value)} placeholder="0" />
              </div>
              <div>
                <Eyebrow>Fats (g)</Eyebrow>
                <Input type="number" value={fats} onChange={e => setFats(e.target.value)} placeholder="0" />
              </div>
            </div>
            <PrimaryBtn color={T.gold} onClick={addMeal} style={{ width: "100%", justifyContent: "center" }}>Log food</PrimaryBtn>
          </div>
        </Modal>
      )}

      {/* Add Preset Modal */}
      {showAddPreset && (
        <Modal title={editingPresetId ? "Edit preset food" : "Create preset food"} onClose={() => { clearPresetForm(); setShowAddPreset(false); }}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Food name</Eyebrow>
              <Input autoFocus value={presetName} onChange={e => setPresetName(e.target.value)} placeholder="e.g. My Protein Bowl" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Eyebrow>Calories</Eyebrow>
                <Input type="number" value={presetCal} onChange={e => setPresetCal(e.target.value)} placeholder="0" />
              </div>
              <div>
                <Eyebrow>Protein (g)</Eyebrow>
                <Input type="number" value={presetProt} onChange={e => setPresetProt(e.target.value)} placeholder="0" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Eyebrow>Carbs (g)</Eyebrow>
                <Input type="number" value={presetCarbs} onChange={e => setPresetCarbs(e.target.value)} placeholder="0" />
              </div>
              <div>
                <Eyebrow>Fats (g)</Eyebrow>
                <Input type="number" value={presetFats} onChange={e => setPresetFats(e.target.value)} placeholder="0" />
              </div>
            </div>
            <PrimaryBtn color={T.gold} onClick={saveCustomPreset} style={{ width: "100%", justifyContent: "center" }}>{editingPresetId ? "Update preset" : "Save preset"}</PrimaryBtn>
          </div>
        </Modal>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <Modal title="Nutrition Settings" onClose={() => { saveGoals(); }}>
          <div className="space-y-4">
            <div>
              <Eyebrow>Calorie Goal</Eyebrow>
              <Input type="number" value={goalCal} onChange={e => setGoalCal(parseFloat(e.target.value) || 0)} placeholder="2000" />
            </div>
            <div>
              <Eyebrow>Protein Goal (g)</Eyebrow>
              <Input type="number" value={goalProt} onChange={e => setGoalProt(parseFloat(e.target.value) || 0)} placeholder="150" />
            </div>
            <div>
              <Eyebrow>Carbs Goal (g)</Eyebrow>
              <Input type="number" value={goalCarbs} onChange={e => setGoalCarbs(parseFloat(e.target.value) || 0)} placeholder="250" />
            </div>
            <div>
              <Eyebrow>Fats Goal (g)</Eyebrow>
              <Input type="number" value={goalFats} onChange={e => setGoalFats(parseFloat(e.target.value) || 0)} placeholder="70" />
            </div>
            <div>
              <Eyebrow>Water Goal (ml)</Eyebrow>
              <Input type="number" value={goalWater} onChange={e => setGoalWater(parseFloat(e.target.value) || 0)} placeholder="2500" />
            </div>
            <div style={{ fontSize: 12, color: T.muted, padding: 10, background: T.surface2, borderRadius: 8 }}>
              ✓ Targets update your saved app data immediately when you close this panel.
            </div>
            <PrimaryBtn color={T.gold} onClick={saveGoals} style={{ width: "100%", justifyContent: "center" }}>Save targets</PrimaryBtn>
          </div>
        </Modal>
      )}
    </div>
  );
}






