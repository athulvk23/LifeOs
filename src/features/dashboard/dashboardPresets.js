export const DASHBOARD_PRESETS = {
  focus: {
    label: "Focus",
    visible: ["score", "focus", "tasks", "habits"],
  },
  day: {
    label: "Daily",
    visible: ["score", "focus", "schedule", "tasks", "habits", "finance", "goals"],
  },
  workday: {
    label: "Workday",
    visible: ["score", "focus", "tasks", "goals", "calendarView", "weeklyTrend"],
  },
  recovery: {
    label: "Recovery",
    visible: ["score", "habits", "schedule", "weeklyTrend", "achievements"],
  },
  minimal: {
    label: "Minimal",
    visible: ["score", "focus", "tasks"],
  },
};

export function applyDashboardPreset(presetName, currentHiddenWidgets, dashboardOrder) {
  const preset = DASHBOARD_PRESETS[presetName] || DASHBOARD_PRESETS.day;
  const visible = new Set(preset.visible);

  const nextHidden = dashboardOrder.filter(id => !visible.has(id));

  return {
    hidden: Array.from(new Set(nextHidden)),
    order: dashboardOrder.filter(id => visible.has(id)).concat(dashboardOrder.filter(id => !visible.has(id))),
  };
}
