export const EMPTY_GOAL_ID = "";

export function normalizeGoalId(value) {
  return typeof value === "string" ? value : "";
}

export function normalizeNutritionEntry(entry = {}) {
  return {
    id: entry.id || `nutrition-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: entry.date || new Date().toISOString().slice(0, 10),
    time: entry.time || "",
    mealType: entry.mealType || "snack",
    name: String(entry.name ?? entry.foodName ?? "").trim(),
    calories: Number(entry.calories) || 0,
    protein: Number(entry.protein) || 0,
    carbs: Number(entry.carbs) || 0,
    fats: Number(entry.fats) || 0,
    goalId: normalizeGoalId(entry.goalId),
  };
}

export function normalizeWaterEntry(entry = {}) {
  return {
    date: entry.date || new Date().toISOString().slice(0, 10),
    ml: Number(entry.ml) || 0,
  };
}

export function normalizeTask(task = {}) {
  return { ...task, goalId: normalizeGoalId(task.goalId), updateGoalProgress: Boolean(task.updateGoalProgress) };
}

export function normalizeHabit(habit = {}) {
  return { ...habit, goalId: normalizeGoalId(habit.goalId) };
}

export function normalizeLearningItem(item = {}) {
  return { ...item, goalId: normalizeGoalId(item.goalId) };
}

export function normalizeTransaction(transaction = {}) {
  return { ...transaction, goalId: normalizeGoalId(transaction.goalId) };
}

export function migrateLifeOSData(data = {}) {
  const calorieLog = (data.calorieLog || []).map(normalizeNutritionEntry);
  const macroLog = (data.macroLog || []).map(normalizeNutritionEntry);
  const nutritionById = new Map([...calorieLog, ...macroLog].map(entry => [entry.id, entry]));

  return {
    ...data,
    habits: (data.habits || []).map(normalizeHabit),
    tasks: (data.tasks || []).map(normalizeTask),
    learningItems: (data.learningItems || []).map(normalizeLearningItem),
    transactions: (data.transactions || []).map(normalizeTransaction),
    calorieLog: Array.from(nutritionById.values()),
    macroLog: Array.from(nutritionById.values()),
    waterIntake: (data.waterIntake || []).map(normalizeWaterEntry),
  };
}
