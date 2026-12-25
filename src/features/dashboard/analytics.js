export function computeDashboardInsights({ habits, tasks, tx, vitals, today, waterMl, waterGoal }) {
  const habitScore = habits.length > 0
    ? Math.round(
        habits.reduce((sum, h) => sum + (h.completions[today] ? (h.impactWeight || 3) : 0), 0) /
        habits.reduce((sum, h) => sum + (h.impactWeight || 3), 0) * 100
      )
    : 0;

  const tasksDone = tasks.filter(t => t.done).length;
  const taskScore = tasks.length > 0 ? Math.round((tasksDone / tasks.length) * 100) : 0;

  const income = tx.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = tx.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const financeHealth = income > 0 ? Math.round((1 - Math.min(expense / income, 1)) * 100) : 50;

  const waterProgress = Math.round(Math.min((waterMl / waterGoal) * 100, 100));

  return {
    habitScore,
    taskScore,
    financeHealth,
    waterProgress,
  };
}
