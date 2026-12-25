import React, { useState, useEffect, useMemo } from "react"; import { uid, todayStr, fmtDate, fmtMoney, fmtTime12, daysAgoArr, TRANSACTION_CATEGORIES, MEMORY_CATEGORIES, MOODS, PRESET_FOODS, LEARNING_CATEGORIES, goalCountdown, nowTimeStr } from "../../shared/appSupport"; import { normalizeNutritionEntry, normalizeLearningItem, normalizeTransaction } from "../../shared/models/lifeosData"; import { T, GRAD, gradId, glow, Panel, Eyebrow, IconBtn, PrimaryBtn, Input, Select, Modal, Ring } from "../../shared/ui/primitives"; import * as Icons from "lucide-react"; const { Plus, X, Trash2, Edit3, Archive, ArchiveRestore, Star, GripVertical, Download, Upload, Settings2, RotateCcw, Cloud, CloudRain, CloudSnow, Sun, MapPin, Check, Search, Calendar, Cake, Gift, Phone, Users, Lock, AlertTriangle, Utensils, Coffee, Cookie, Droplet, Timer, Play, Pause, Circle, CheckCircle2, BookOpen, GraduationCap, Flame, Target, Wallet, Dumbbell, Award, Link2, Tag, AlignLeft, ListChecks, Paperclip, SlidersHorizontal, Hourglass, Trophy, Ruler, Heart, Lightbulb, Percent, Bike, Car, Camera, Video, Plane, Send, Navigation, Route, Bell, BellRing, BellOff, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, Filter, Repeat, Minus, MoreHorizontal } = Icons; import { LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, ReferenceLine } from "recharts";
export function FinanceModule({ tx, setTx, budgets, setBudgets, savingsGoals, setSavingsGoals, goals = [], onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [showBudget, setShowBudget] = useState(false);
  const [showGoal, setShowGoal] = useState(false);
  const [editingTxId, setEditingTxId] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [type, setType] = useState("expense");
  const [category, setCategory] = useState("Groceries");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [goalId, setGoalId] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringType, setRecurringType] = useState("monthly");  // monthly, weekly, daily
  const [recurringDay, setRecurringDay] = useState("1");  // day of month for monthly
  const [budgetCategory, setBudgetCategory] = useState(TRANSACTION_CATEGORIES[0]);
  const [budgetAmount, setBudgetAmount] = useState("");
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalEmoji, setGoalEmoji] = useState("🎯");
  const [goalDate, setGoalDate] = useState("");

  const income = tx.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = tx.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const net = income - expense;
  const thisMonth = todayStr().slice(0, 7);
  const monthlyExpense = tx.filter(t => t.type === "expense" && t.date.startsWith(thisMonth)).reduce((s, t) => s + t.amount, 0);
  const monthlyIncome = tx.filter(t => t.type === "income" && t.date.startsWith(thisMonth)).reduce((s, t) => s + t.amount, 0);

  const byCategory = useMemo(() => {
    const m = {};
    tx.filter(t => t.type === "expense").forEach(t => { m[t.category] = (m[t.category] || 0) + t.amount; });
    return Object.entries(m).map(([name, value]) => ({ name, value }));
  }, [tx]);

  const trend = useMemo(() => {
    const days = daysAgoArr(14);
    let running = 0;
    return days.map(d => {
      const dayNet = tx.filter(t => t.date === d).reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0);
      running += dayNet;
      return { date: fmtDate(d), balance: Math.round(running * 100) / 100 };
    });
  }, [tx]);

  const pieColors = [T.teal, T.brass, T.coral, T.violet, "#5B8DEF", "#F2B84B"];
  
  const totalSavings = savingsGoals.reduce((s, g) => s + (g.current || 0), 0);
  const totalGoalTarget = savingsGoals.reduce((s, g) => s + (g.target || 0), 0);
  const savingsProgress = totalGoalTarget > 0 ? Math.round((totalSavings / totalGoalTarget) * 100) : 0;

  const addTx = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return;
    const record = normalizeTransaction({ id: editingTxId || uid(), date: todayStr(), type, category, amount: amt, note, recurring: isRecurring, recurringType, recurringDay, goalId });
    setTx(editingTxId ? tx.map(item => item.id === editingTxId ? record : item) : [record, ...tx]);
    setAmount(""); setNote(""); setGoalId(""); setShowAdd(false); setIsRecurring(false);
    setEditingTxId(null);
  };

  const editTx = transaction => {
    setEditingTxId(transaction.id); setType(transaction.type); setCategory(transaction.category); setAmount(String(transaction.amount)); setNote(transaction.note || ""); setGoalId(transaction.goalId || ""); setIsRecurring(!!transaction.recurring); setRecurringType(transaction.recurringType || "monthly"); setRecurringDay(transaction.recurringDay || "1"); setShowAdd(true);
  };

  const removeTx = (id) => {
    const item = tx.find(transaction => transaction.id === id);
    if (!item || !window.confirm(`Delete this ${item.type}?`)) return;
    setTx(tx.filter(t => t.id !== id));
    onDelete?.(item);
  };

  const addBudget = () => {
    if (!budgetCategory.trim() || !budgetAmount) return;
    const existing = budgets.findIndex(b => b.category === budgetCategory && b.month === thisMonth);
    if (existing >= 0) {
      setBudgets(budgets.map((b, i) => i === existing ? { ...b, limit: parseFloat(budgetAmount) } : b));
    } else {
      setBudgets([...budgets, { id: uid(), category: budgetCategory, limit: parseFloat(budgetAmount), spent: 0, month: thisMonth }]);
    }
    setBudgetCategory(""); setBudgetAmount(""); setShowBudget(false);
  };

  const addGoal = () => {
    if (!goalName.trim() || !goalTarget) return;
    setSavingsGoals([{ id: uid(), name: goalName.trim(), target: parseFloat(goalTarget), current: 0, emoji: goalEmoji, dueDate: goalDate, createdAt: todayStr() }, ...savingsGoals]);
    setGoalName(""); setGoalTarget(""); setGoalEmoji("🎯"); setGoalDate(""); setShowGoal(false);
  };

  const updateGoal = (id, updates) => setSavingsGoals(savingsGoals.map(g => g.id === id ? { ...g, ...updates } : g));
  const removeGoal = (id) => setSavingsGoals(savingsGoals.filter(g => g.id !== id));

  const exportTransactionsCSV = () => {
    if (tx.length === 0) return;
    const headers = ["Date", "Type", "Category", "Amount", "Note"];
    const rows = tx.map(t => [t.date, t.type, t.category, t.amount, t.note || ""]);
    const csv = [headers, ...rows].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transactions-${todayStr()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  const monthlyBudgets = budgets.filter(b => b.month === thisMonth);
  const monthlyExpenseByCategory = {};
  tx.filter(t => t.type === "expense" && t.date.startsWith(thisMonth)).forEach(t => {
    monthlyExpenseByCategory[t.category] = (monthlyExpenseByCategory[t.category] || 0) + t.amount;
  });

  return (
    <div className="finance-module space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Eyebrow color={T.teal}>Capital & Flow</Eyebrow>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: T.text }}>Finance</h2>
        </div>
        <div className="flex gap-2 flex-wrap">
          <PrimaryBtn color={T.teal} onClick={() => setShowAdd(true)}><Plus size={16} /> Transaction</PrimaryBtn>
          <button onClick={() => { setActiveTab("budgets"); setShowBudget(true); }} className="px-3 py-2 rounded-lg text-sm font-medium" style={{ color: T.brass, border: `1px solid ${T.line}`, background: T.surface2 }}><Plus size={16} /> Budget</button>
          <button onClick={() => { setActiveTab("savings"); setShowGoal(true); }} className="px-3 py-2 rounded-lg text-sm font-medium" style={{ color: T.violet, border: `1px solid ${T.line}`, background: T.surface2 }}><Plus size={16} /> Goal</button>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[{ id: "overview", label: "Overview" }, { id: "budgets", label: "Budgets" }, { id: "savings", label: "Savings" }].map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)} className="px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: activeTab === t.id ? T.teal + "22" : T.surface2, color: activeTab === t.id ? T.teal : T.muted, border: `1px solid ${activeTab === t.id ? T.teal : T.line}` }}>
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Panel style={{ padding: 16 }}>
              <Eyebrow>This month income</Eyebrow>
              <div className="flex items-center gap-1 break-words" style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 20, color: T.teal, overflowWrap: "anywhere" }}>
                <TrendingUp size={18} /> {fmtMoney(monthlyIncome)}
              </div>
            </Panel>
            <Panel style={{ padding: 16 }}>
              <Eyebrow>This month spent</Eyebrow>
              <div className="flex items-center gap-1 break-words" style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 20, color: T.coral, overflowWrap: "anywhere" }}>
                <TrendingDown size={18} /> {fmtMoney(monthlyExpense)}
              </div>
            </Panel>
            <Panel style={{ padding: 16 }}>
              <Eyebrow>Total savings</Eyebrow>
              <div className="break-words" style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 20, color: T.teal, overflowWrap: "anywhere" }}>
                {fmtMoney(totalSavings)}
              </div>
            </Panel>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <Panel style={{ padding: 16 }} className="md:col-span-2">
              <Eyebrow>14-day balance trend</Eyebrow>
              <div style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend}>
                    <defs>
                      <linearGradient id="bal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={T.teal} stopOpacity={0.4} />
                        <stop offset="100%" stopColor={T.teal} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={T.line} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" stroke={T.muted} fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke={T.muted} fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text }} />
                    <Area type="monotone" dataKey="balance" stroke={T.teal} fill="url(#bal)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel style={{ padding: 16 }}>
              <Eyebrow>Spend by category</Eyebrow>
              <div style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                      {byCategory.map((_, i) => <Cell key={i} fill={pieColors[i % pieColors.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <Panel style={{ padding: 0 }}>
            <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: `1px solid ${T.line}` }}>
              <Eyebrow>Recent transactions</Eyebrow>
              {tx.length > 0 && <button onClick={exportTransactionsCSV} className="flex items-center gap-1 px-2 py-1 text-xs rounded" style={{ background: T.teal + "22", color: T.teal }}><Download size={13} /> CSV</button>}
            </div>
            <div>
              {tx.slice(0, 10).map(t => (
                <div key={t.id} className="flex items-center justify-between px-4 py-3" style={{ borderBottom: `1px solid ${T.line}` }}>
                  <div>
                    <div style={{ color: T.text, fontSize: 14 }}>{t.note || t.category}</div>
                    <div style={{ color: T.muted, fontSize: 12 }}>{t.category} · {fmtDate(t.date)}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div style={{ fontFamily: "JetBrains Mono, monospace", color: t.type === "income" ? T.teal : T.coral }}>
                      {t.type === "income" ? "+" : "-"}{fmtMoney(t.amount).replace("-", "")}
                    </div>
                    <IconBtn title="Delete transaction" danger onClick={() => removeTx(t.id)}><Trash2 size={14} /></IconBtn>
                    <IconBtn title="Edit transaction" onClick={() => editTx(t)}><Edit3 size={14} /></IconBtn>
                  </div>
                </div>
              ))}
              {tx.length === 0 && <div className="text-center py-10" style={{ color: T.muted }}>No transactions yet.</div>}
            </div>
          </Panel>
        </>
      )}

      {activeTab === "budgets" && (
        <div className="space-y-4">
          {monthlyBudgets.length === 0 ? (
            <Panel style={{ padding: 18 }}>
              <div style={{ color: T.muted }}>No budgets set for this month. Create a budget to track your spending.</div>
            </Panel>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {monthlyBudgets.map(budget => {
                const spent = monthlyExpenseByCategory[budget.category] || 0;
                const remaining = budget.limit - spent;
                const pctUsed = (spent / budget.limit) * 100;
                const isOver = spent > budget.limit;
                return (
                  <Panel key={budget.id} style={{ padding: 14 }}>
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <div style={{ color: T.text, fontWeight: 600 }}>{budget.category}</div>
                        <div style={{ color: T.muted, fontSize: 12 }}>{fmtMoney(spent)} of {fmtMoney(budget.limit)}</div>
                      </div>
                      <IconBtn title="Delete budget" danger onClick={() => setBudgets(budgets.filter(b => b.id !== budget.id))}><Trash2 size={14} /></IconBtn>
                    </div>
                    <div style={{ background: T.surface2, borderRadius: 8, height: 6, overflow: "hidden" }}>
                      <div style={{ background: isOver ? T.coral : pctUsed > 75 ? T.brass : T.teal, height: "100%", width: `${Math.min(pctUsed, 100)}%`, transition: "width 0.2s" }} />
                    </div>
                    <div className="flex justify-between text-xs mt-1" style={{ color: T.muted }}>
                      <span>{Math.round(pctUsed)}% used</span>
                      <span>{isOver ? "Over by " + fmtMoney(spent - budget.limit) : fmtMoney(remaining) + " remaining"}</span>
                    </div>
                  </Panel>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "savings" && (
        <div className="space-y-4">
          {savingsGoals.length === 0 ? (
            <Panel style={{ padding: 18 }}>
              <div style={{ color: T.muted }}>No savings goals yet. Create one to track your financial goals.</div>
            </Panel>
          ) : (
            <>
              <Panel style={{ padding: 16 }}>
                <Eyebrow>Overall progress</Eyebrow>
                <div style={{ marginTop: 10 }}>
                  <div className="flex justify-between text-sm mb-2">
                    <span style={{ color: T.text, fontWeight: 600 }}>{fmtMoney(totalSavings)} of {fmtMoney(totalGoalTarget)}</span>
                    <span style={{ color: T.muted }}>{savingsProgress}%</span>
                  </div>
                  <div style={{ background: T.surface2, borderRadius: 8, height: 8, overflow: "hidden" }}>
                    <div style={{ background: T.teal, height: "100%", width: `${savingsProgress}%`, transition: "width 0.2s" }} />
                  </div>
                </div>
              </Panel>
              <div className="grid grid-cols-1 gap-3">
                {savingsGoals.map(goal => {
                  const pctComplete = (goal.current / goal.target) * 100;
                  return (
                    <Panel key={goal.id} style={{ padding: 14 }}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div style={{ fontSize: 20 }}>{goal.emoji} <span style={{ color: T.text, fontWeight: 600 }}>{goal.name}</span></div>
                          <div style={{ color: T.muted, fontSize: 12 }}>{fmtMoney(goal.current)} of {fmtMoney(goal.target)}</div>
                          {goal.dueDate && <div style={{ color: T.muted, fontSize: 11 }}>Due {fmtDate(goal.dueDate)}</div>}
                        </div>
                        <IconBtn title="Delete goal" danger onClick={() => removeGoal(goal.id)}><Trash2 size={14} /></IconBtn>
                      </div>
                      <div style={{ background: T.surface2, borderRadius: 8, height: 6, overflow: "hidden", marginTop: 8 }}>
                        <div style={{ background: T.teal, height: "100%", width: `${pctComplete}%`, transition: "width 0.2s" }} />
                      </div>
                      <div className="flex justify-between text-xs mt-1" style={{ color: T.muted }}>
                        <span>{Math.round(pctComplete)}% complete</span>
                        <button onClick={() => updateGoal(goal.id, { current: goal.current + 1000 })} style={{ color: T.teal, cursor: "pointer" }}>+ Add ₹1k</button>
                      </div>
                    </Panel>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {showAdd && (
        <Modal title={editingTxId ? "Edit transaction" : "Log transaction"} onClose={() => { setShowAdd(false); setEditingTxId(null); }}>
          <div className="space-y-3">
            <div className="flex gap-2">
              {["expense", "income"].map(tp => (
                <button key={tp} onClick={() => setType(tp)}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold capitalize"
                  style={{ background: type === tp ? (tp === "income" ? T.teal : T.coral) : T.surface2, color: type === tp ? "#12141A" : T.muted }}>
                  {tp}
                </button>
              ))}
            </div>
            <div>
              <Eyebrow>Category</Eyebrow>
              <Select value={category} onChange={e => setCategory(e.target.value)}>
                {TRANSACTION_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Eyebrow>Amount</Eyebrow>
              <Input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" />
            </div>
            <div>
              <Eyebrow>Note (optional)</Eyebrow>
              <Input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Weekly shop" />
            </div>
            {goals.length > 0 && <div><Eyebrow>Goal (optional)</Eyebrow><Select value={goalId} onChange={e => setGoalId(e.target.value)}><option value="">No linked goal</option>{goals.filter(goal => !goal.archived).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</Select></div>}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} style={{ cursor: "pointer", width: 18, height: 18 }} />
              <label style={{ color: T.muted, fontSize: 13, cursor: "pointer" }}>Make this recurring</label>
            </div>
            {isRecurring && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Eyebrow>Recurring type</Eyebrow>
                  <Select value={recurringType} onChange={e => setRecurringType(e.target.value)}>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </Select>
                </div>
                {recurringType === "monthly" && (
                  <div>
                    <Eyebrow>Day of month</Eyebrow>
                    <Input type="number" min="1" max="31" value={recurringDay} onChange={e => setRecurringDay(e.target.value)} />
                  </div>
                )}
              </div>
            )}
            <PrimaryBtn color={T.teal} onClick={addTx} style={{ width: "100%", justifyContent: "center" }}>{editingTxId ? "Update" : "Save"}</PrimaryBtn>
          </div>
        </Modal>
      )}

      {showBudget && (
        <Modal title="Set budget" onClose={() => setShowBudget(false)}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Category</Eyebrow>
              <Select autoFocus value={budgetCategory} onChange={e => setBudgetCategory(e.target.value)}>
                {TRANSACTION_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Eyebrow>Monthly limit (₹)</Eyebrow>
              <Input type="number" value={budgetAmount} onChange={e => setBudgetAmount(e.target.value)} placeholder="5000" />
            </div>
            <PrimaryBtn color={T.brass} onClick={addBudget} style={{ width: "100%", justifyContent: "center" }}>Create budget</PrimaryBtn>
          </div>
        </Modal>
      )}

      {showGoal && (
        <Modal title="Create savings goal" onClose={() => setShowGoal(false)}>
          <div className="space-y-3">
            <div>
              <Eyebrow>Goal name</Eyebrow>
              <Input autoFocus value={goalName} onChange={e => setGoalName(e.target.value)} placeholder="e.g. Dream Car" />
            </div>
            <div>
              <Eyebrow>Emoji</Eyebrow>
              <Input value={goalEmoji} onChange={e => setGoalEmoji(e.target.value)} placeholder="🎯" maxLength="2" />
            </div>
            <div>
              <Eyebrow>Target amount (₹)</Eyebrow>
              <Input type="number" value={goalTarget} onChange={e => setGoalTarget(e.target.value)} placeholder="1000000" />
            </div>
            <div>
              <Eyebrow>Target date (optional)</Eyebrow>
              <Input type="date" value={goalDate} onChange={e => setGoalDate(e.target.value)} />
            </div>
            <PrimaryBtn color={T.violet} onClick={addGoal} style={{ width: "100%", justifyContent: "center" }}>Create goal</PrimaryBtn>
          </div>
        </Modal>
      )}
    </div>
  );
}






