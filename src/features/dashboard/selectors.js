import { normalizeNutritionEntry, normalizeWaterEntry } from "../../shared/models/lifeosData";

const toNumber = value => Number(value) || 0;
export function getHabitStats(habits = [], date, dates = []) {
  const active = habits.filter(habit => !habit.archived);
  const completed = active.filter(habit => habit.completions?.[date]).length;
  const period = dates.length ? dates : [date];
  const consistency = active.length ? Math.round(active.reduce((sum, habit) => sum + period.filter(day => habit.completions?.[day]).length / period.length, 0) / active.length * 100) : null;
  return { total: active.length, completed, missed: Math.max(0, active.length - completed), completionRate: active.length ? Math.round(completed / active.length * 100) : null, consistency };
}

export function getTaskStats(tasks = [], date) {
  const completed = tasks.filter(task => task.done).length;
  const due = tasks.filter(task => !task.done && task.dueDate && task.dueDate <= date).length;
  return { total: tasks.length, completed, remaining: tasks.length - completed, due, completionRate: tasks.length ? Math.round(completed / tasks.length * 100) : null };
}

export function getGoalStats(goals = []) {
  const active = goals.filter(goal => !goal.archived);
  return { total: active.length, averageProgress: active.length ? Math.round(active.reduce((sum, goal) => sum + toNumber(goal.progress), 0) / active.length) : null, completed: active.filter(goal => toNumber(goal.progress) >= 100).length };
}

export function getFinanceStats(tx = [], date, dailyBudget = 0) {
  const todayExpense = tx.filter(entry => entry.type === "expense" && entry.date === date).reduce((sum, entry) => sum + toNumber(entry.amount), 0);
  const month = date.slice(0, 7);
  const income = tx.filter(entry => entry.type === "income" && entry.date.startsWith(month)).reduce((sum, entry) => sum + toNumber(entry.amount), 0);
  const expense = tx.filter(entry => entry.type === "expense" && entry.date.startsWith(month)).reduce((sum, entry) => sum + toNumber(entry.amount), 0);
  return { todayExpense, income, expense, net: income - expense, remainingBudget: dailyBudget ? dailyBudget - todayExpense : null };
}

export function getNutritionStats(calorieLog = [], macroLog = [], date, vitals = {}) {
  const entries = getDashboardMeals(calorieLog, macroLog).filter(entry => entry.date === date);
  const totals = entries.reduce((result, entry) => ({ calories: result.calories + toNumber(entry.calories), protein: result.protein + toNumber(entry.protein), carbs: result.carbs + toNumber(entry.carbs), fats: result.fats + toNumber(entry.fats) }), { calories: 0, protein: 0, carbs: 0, fats: 0 });
  const calorieGoal = toNumber(vitals.caloriesGoal);
  return { ...totals, count: entries.length, calorieGoal, caloriesRemaining: calorieGoal ? calorieGoal - totals.calories : null };
}

export function getLearningStats(items = [], date, dates = []) {
  const period = dates.length ? dates : [date];
  const minutes = items.reduce((sum, item) => sum + (item.sessions || []).filter(session => period.includes(session.date)).reduce((inner, session) => inner + toNumber(session.minutes), 0), 0);
  return { minutes, hours: Math.round(minutes / 60 * 10) / 10, resources: items.length, completed: items.filter(item => item.status === "completed" || toNumber(item.progress) >= 100).length };
}

export function getJournalStats(journal = [], date, dates = []) {
  const entries = journal.filter(entry => (dates.length ? dates.includes(entry.date) : entry.date === date));
  const moods = entries.map(entry => toNumber(entry.mood)).filter(mood => Number.isFinite(mood));
  return { entries: entries.length, averageMood: moods.length ? Math.round(moods.reduce((sum, mood) => sum + mood, 0) / moods.length * 10) / 10 : null, todayEntry: journal.find(entry => entry.date === date) || null };
}

export function getWeeklyReview({ today, habits = [], tasks = [], goals = [], tx = [], calorieLog = [], macroLog = [], learningItems = [], journal = [] }) {
  const dates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T00:00:00`);
    date.setDate(date.getDate() - (6 - index));
    return date.toISOString().slice(0, 10);
  });
  const habit = getHabitStats(habits, today, dates);
  const task = getTaskStats(tasks, today);
  const finance = getFinanceStats(tx, today);
  const nutrition = dates.map(date => getNutritionStats(calorieLog, macroLog, date).calories);
  const learning = getLearningStats(learningItems, today, dates);
  const journalStats = getJournalStats(journal, today, dates);
  const goal = getGoalStats(goals);
  const bestArea = [
    { label: "Habits", value: habit.consistency ?? 0 },
    { label: "Tasks", value: task.completionRate ?? 0 },
    { label: "Goals", value: goal.averageProgress ?? 0 },
  ].sort((a, b) => b.value - a.value)[0];
  return { dates, habit, task, goal, finance, nutrition, learning, journal: journalStats, bestArea: bestArea?.label || null };
}

export function getDashboardMeals(calorieLog = [], macroLog = []) {
  const legacy = calorieLog.map(normalizeNutritionEntry);
  const modern = macroLog.map(normalizeNutritionEntry);
  const byId = new Map();
  [...legacy, ...modern].forEach(entry => {
    if (entry.id) byId.set(entry.id, entry);
  });
  return Array.from(byId.values());
}

export function getWaterForDate(date, waterLog = {}, waterIntake = []) {
  const legacy = toNumber(waterLog?.[date]);
  const modern = waterIntake.map(normalizeWaterEntry).filter(entry => entry.date === date).reduce((sum, entry) => sum + toNumber(entry.ml), 0);
  return Math.max(legacy, modern);
}

export function getDashboardOverview({ today, habits = [], tasks = [], goals = [], tx = [], calorieLog = [], macroLog = [], waterLog = {}, waterIntake = [], learningItems = [], journal = [], people = [] }) {
  const habitStats = getHabitStats(habits, today);
  const taskStats = getTaskStats(tasks, today);
  const goalStats = getGoalStats(goals);
  const financeStats = getFinanceStats(tx, today);
  const nutritionStats = getNutritionStats(calorieLog, macroLog, today);
  const learningStats = getLearningStats(learningItems, today);
  const journalStats = getJournalStats(journal, today);
  const upcomingRelationship = people
    .flatMap(person => [
      person.birthday ? { label: `${person.name}'s birthday`, date: person.birthday } : null,
      ...(person.importantDates || []).map(date => ({ label: `${person.name}: ${date.label}`, date: date.date })),
    ])
    .filter(Boolean)
    .filter(item => item.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  const relationshipFollowUps = people
    .map(person => {
      if (!person.contactFrequencyDays) return null;
      const daysSinceContact = person.lastContact ? Math.floor((new Date(`${today}T00:00:00`) - new Date(`${person.lastContact}T00:00:00`)) / 86400000) : null;
      if (daysSinceContact != null && daysSinceContact < person.contactFrequencyDays) return null;
      return { label: `Reach out to ${person.name}`, personId: person.id, daysSinceContact };
    })
    .filter(Boolean)
    .sort((a, b) => (b.daysSinceContact ?? Infinity) - (a.daysSinceContact ?? Infinity));

  return {
    tasks: taskStats,
    habits: habitStats,
    goals: { active: goalStats.total, averageProgress: goalStats.averageProgress },
    finance: { spentToday: financeStats.todayExpense },
    nutrition: { calories: nutritionStats.calories, water: getWaterForDate(today, waterLog, waterIntake) },
    learning: { minutes: learningStats.minutes },
    journal: journalStats.todayEntry ? { mood: journalStats.todayEntry.mood, hasEntry: true } : { mood: null, hasEntry: false },
    upcomingRelationship,
    upcomingRelationship,
    relationshipFollowUps,
  };
}

export function getAvailableLifeScore({ tasks = [], habits = [], goals = [], tx = [], calorieLog = [], macroLog = [], learningItems = [], journal = [], vitals = {}, today }) {
  const scores = [];
  const activeHabits = habits.filter(habit => !habit.archived);
  if (tasks.length) scores.push({ label: "Tasks", value: tasks.filter(task => task.done).length / tasks.length * 100, color: "#5B8DEF", weight: 25 });
  if (activeHabits.length) scores.push({ label: "Habits", value: activeHabits.filter(habit => habit.completions[today]).length / activeHabits.length * 100, color: "#C9A961", weight: 25 });
  const activeGoals = goals.filter(goal => !goal.archived);
  if (activeGoals.length) scores.push({ label: "Goals", value: activeGoals.reduce((sum, goal) => sum + toNumber(goal.progress), 0) / activeGoals.length, color: "#9B6DD6", weight: 15 });
  if (tx.length) {
    const month = today.slice(0, 7);
    const income = tx.filter(entry => entry.type === "income" && entry.date.startsWith(month)).reduce((sum, entry) => sum + toNumber(entry.amount), 0);
    const expense = tx.filter(entry => entry.type === "expense" && entry.date.startsWith(month)).reduce((sum, entry) => sum + toNumber(entry.amount), 0);
    scores.push({ label: "Finance", value: income ? Math.max(0, Math.min(100, (1 - expense / income) * 100)) : 50, color: "#4DB8A8", weight: 15 });
  }
  const meals = getDashboardMeals(calorieLog, macroLog).filter(entry => entry.date === today);
  if (meals.length) {
    const calories = meals.reduce((sum, entry) => sum + toNumber(entry.calories), 0);
    const calorieGoal = toNumber(vitals.caloriesGoal) || 2200;
    const nutritionScore = Math.max(0, Math.round((1 - Math.abs(calories - calorieGoal) / calorieGoal) * 100));
    scores.push({ label: "Nutrition", value: nutritionScore, color: "#F2B84B", weight: 10 });
  }
  const studyMinutes = learningItems.reduce((sum, item) => sum + (item.sessions || []).filter(session => session.date === today).reduce((inner, session) => inner + toNumber(session.minutes), 0), 0);
  if (studyMinutes || learningItems.length) scores.push({ label: "Learning", value: studyMinutes ? 100 : 0, color: "#5B8DEF", weight: 5 });
  if (journal.some(entry => entry.date === today)) scores.push({ label: "Well-being", value: 100, color: "#F56565", weight: 5 });
  const totalWeight = scores.reduce((sum, score) => sum + score.weight, 0);
  return { score: totalWeight ? Math.round(scores.reduce((sum, score) => sum + score.value * score.weight, 0) / totalWeight) : 0, categories: scores };
}
