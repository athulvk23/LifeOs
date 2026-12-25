export const WIDGET_DEFS = {
  score: { id: "score", label: "Today's Score", category: "core" },
  focus: { id: "focus", label: "Today's Focus", category: "core" },
  schedule: { id: "schedule", label: "Today's Schedule", category: "planning" },
  tasks: { id: "tasks", label: "Tasks", category: "planning" },
  habits: { id: "habits", label: "Habits", category: "core" },
  finance: { id: "finance", label: "Finance", category: "life" },
  goals: { id: "goals", label: "Goal Progress", category: "life" },
  weeklyTrend: { id: "weeklyTrend", label: "Weekly Trend", category: "analytics" },
  streakCalendar: { id: "streakCalendar", label: "Streak Calendar", category: "analytics" },
  calendarView: { id: "calendarView", label: "Calendar View", category: "planning" },
  achievements: { id: "achievements", label: "Achievements", category: "motivation" },
};

export const DEFAULT_DASHBOARD_ORDER = [
  "score",
  "focus",
  "schedule",
  "tasks",
  "habits",
  "finance",
  "goals",
  "weeklyTrend",
  "streakCalendar",
  "calendarView",
  "achievements",
];

export const DEFAULT_DASHBOARD_LAYOUT = {
  order: DEFAULT_DASHBOARD_ORDER,
  hidden: [],
};

export function reconcileWidgetOrder(savedOrder) {
  const currentIds = Object.keys(WIDGET_DEFS);
  const missing = currentIds.filter(id => !savedOrder.includes(id));
  return [...savedOrder.filter(id => currentIds.includes(id)), ...missing];
}
