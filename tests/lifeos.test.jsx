import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { getAvailableLifeScore, getGoalStats, getHabitStats, getLearningStats, getNutritionStats, getWaterForDate, getDashboardOverview } from "../src/features/dashboard/selectors";
import { migrateLifeOSData, normalizeNutritionEntry } from "../src/shared/models/lifeosData";
import { usePersisted } from "../src/shared/hooks/usePersisted";
import { QuickAddModal } from "../src/shared/ui/QuickAddModal";

const emptyActions = () => ({
  habits: [], goals: [], tasks: [], tx: [], calorieLog: [], learningItems: [], journal: [], memories: [], people: [],
  setHabits: vi.fn(), setGoals: vi.fn(), setTasks: vi.fn(), setTx: vi.fn(), setCalorieLog: vi.fn(), setLearningItems: vi.fn(), setJournal: vi.fn(), setMemories: vi.fn(), setPeople: vi.fn(),
});

function PersistedProbe({ onValue }) {
  const [value, setValue, loaded] = usePersisted("test:persisted", { count: 0 });
  return <button onClick={() => { setValue({ count: value.count + 1 }); onValue(loaded); }}>{value.count}</button>;
}

describe("LifeOS calculations", () => {
  it("calculates weighted score and clamps over-target nutrition to zero", () => {
    const result = getAvailableLifeScore({
      today: "2026-09-03",
      tasks: [{ done: true }], habits: [], goals: [], tx: [], learningItems: [], journal: [],
      calorieLog: [{ id: "meal", date: "2026-09-03", calories: 4400 }], macroLog: [], vitals: { caloriesGoal: 2200 },
    });
    expect(result.categories.find(category => category.label === "Nutrition").value).toBe(0);
    expect(result.score).toBe(71);
  });

  it("keeps date and timezone boundaries deterministic", () => {
    expect(getWaterForDate("2026-09-03", { "2026-09-02": 500, "2026-09-03": 750 }, [])).toBe(750);
    const review = getDashboardOverview({ today: "2026-09-03", habits: [], tasks: [], goals: [], tx: [], calorieLog: [], macroLog: [], waterLog: {}, waterIntake: [], learningItems: [], journal: [], people: [] });
    expect(review.upcomingRelationship).toBeNull();
  });

  it("returns explicit empty states for score, goals, habits, and nutrition", () => {
    expect(getAvailableLifeScore({ today: "2026-09-03" })).toEqual({ score: 0, categories: [] });
    expect(getGoalStats([])).toEqual({ total: 0, averageProgress: null, completed: 0 });
    expect(getHabitStats([], "2026-09-03")).toMatchObject({ total: 0, completed: 0, completionRate: null });
    expect(getNutritionStats([], [], "2026-09-03")).toMatchObject({ count: 0, calories: 0, caloriesRemaining: null });
  });

  it("reports learning progress from zero, intermediate, and complete resources", () => {
    const items = [
      { progress: 0, status: "not_started", sessions: [] },
      { progress: 50, status: "in_progress", sessions: [{ date: "2026-09-03", minutes: 30 }] },
      { progress: 100, status: "completed", sessions: [] },
    ];
    expect(getLearningStats(items, "2026-09-03")).toEqual({ minutes: 30, hours: 0.5, resources: 3, completed: 1 });
  });

  it("preserves goal relationships in normalized data and overview follow-ups", () => {
    const migrated = migrateLifeOSData({ habits: [{ id: "h", goalId: "g" }], tasks: [{ id: "t", goalId: "g" }] });
    expect(migrated.habits[0].goalId).toBe("g");
    expect(migrated.tasks[0].goalId).toBe("g");
    const overview = getDashboardOverview({ today: "2026-09-03", people: [{ id: "p", name: "A", lastContact: "2026-08-01", contactFrequencyDays: 14 }], goals: [] });
    expect(overview.relationshipFollowUps[0]).toMatchObject({ personId: "p", label: "Reach out to A" });
  });
});

describe("Quick Add and persistence", () => {
  beforeEach(() => localStorage.clear());

  it("validates Quick Add and reports a successful task", () => {
    const actions = emptyActions();
    const onSuccess = vi.fn();
    render(<QuickAddModal actions={actions} onClose={vi.fn()} onSuccess={onSuccess} />);
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByText("Add a name or short description first.")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Type something…"), { target: { value: "Call dentist" } });
    fireEvent.click(screen.getByText("Save"));
    expect(actions.setTasks).toHaveBeenCalledOnce();
    expect(onSuccess).toHaveBeenCalledWith("Task added successfully.", "success");
  });

  it("persists updates and keeps backup data JSON round-trippable", async () => {
    const onValue = vi.fn();
    render(<PersistedProbe onValue={onValue} />);
    fireEvent.click(screen.getByRole("button", { name: "0" }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("test:persisted"))).toEqual({ count: 1 }));
    expect(onValue).toHaveBeenCalledWith(true);
    const backup = { calorieLog: [{ id: "m", name: "Meal", date: "2026-09-03", calories: "500" }] };
    const restored = migrateLifeOSData(JSON.parse(JSON.stringify(backup)));
    expect(restored.calorieLog[0]).toMatchObject(normalizeNutritionEntry(backup.calorieLog[0]));
  });
});
