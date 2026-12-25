import React, { useState } from "react";
import { Check, CheckCircle2, ChevronRight, LayoutGrid, Plus, SlidersHorizontal, Sparkles, Target, Wallet } from "lucide-react";
import { T, PrimaryBtn } from "./primitives";

export const onboardingStorageKey = userId => `lifeos:onboarding:${userId}`;

export function LifeOSOnboarding({ user, profile, setProfile, onComplete, onSkip }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.name || user?.name || "");
  const [focusAreas, setFocusAreas] = useState(profile?.focusAreas || []);
  const areas = ["Productivity", "Finance", "Health", "Learning", "Goals", "Relationships"];
  const slides = [
    { title: "Welcome to LifeOS", body: "Your personal operating system for building a better life.", icon: Sparkles, color: T.brass },
    { title: "See your life at a glance", body: "Your Dashboard brings together Life Score, today’s overview, priorities, insights, and goals.", icon: LayoutGrid, color: T.sky },
    { title: "Turn goals into action", body: "Connect a goal like Learn Python to tasks, habits, and progress that move it forward.", icon: Target, color: T.violet },
    { title: "Track what matters", body: "Finance, nutrition, learning, journal, memories, and your network all have a place here.", icon: Wallet, color: T.teal },
    { title: "Quick Add", body: "Capture anything in seconds with the global plus button: tasks, habits, meals, money, and more.", icon: Plus, color: T.gold },
    { title: "Make LifeOS yours", body: "Choose the areas that matter most right now. You can change this later.", icon: SlidersHorizontal, color: T.coral },
    { title: "You’re ready.", body: "LifeOS learns from what you track and helps you understand your progress.", icon: CheckCircle2, color: T.teal },
  ];
  const current = slides[step];
  const Icon = current.icon;
  const finish = skipped => {
    if (!skipped) setProfile(previous => ({ ...previous, name: name.trim(), focusAreas }));
    localStorage.setItem(onboardingStorageKey(user.id), JSON.stringify({ completed: true, completedAt: new Date().toISOString() }));
    (skipped ? onSkip : onComplete)();
  };
  const toggleArea = area => setFocusAreas(previous => previous.includes(area) ? previous.filter(item => item !== area) : [...previous, area]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: `radial-gradient(circle at 50% 0%, ${current.color}20, transparent 48%), ${T.bg}` }}>
      <section className="w-full max-w-lg rounded-3xl border p-5 sm:p-8" style={{ background: `${T.surface2}f5`, borderColor: T.line, boxShadow: "0 24px 80px rgba(0,0,0,.4)" }} aria-labelledby="onboarding-title">
        <div className="flex items-center justify-between mb-8"><div className="text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: T.brass }}>LifeOS introduction</div><button type="button" onClick={() => finish(true)} className="text-sm" style={{ color: T.muted }}>Skip</button></div>
        <div className="flex justify-center mb-7"><div className="w-20 h-20 rounded-3xl flex items-center justify-center" style={{ background: `${current.color}20`, color: current.color, boxShadow: `0 0 36px ${current.color}22` }}><Icon size={34} /></div></div>
        <div className="text-center"><h1 id="onboarding-title" className="text-3xl font-semibold" style={{ color: T.text, fontFamily: "Fraunces, serif" }}>{current.title}</h1><p className="mt-3 text-sm leading-6" style={{ color: T.muted }}>{current.body}</p></div>
        {step === 1 && <div className="grid grid-cols-2 gap-2 mt-6 text-xs">{["Life Score", "Today Overview", "Priorities", "Insights"].map(item => <div key={item} className="rounded-xl p-3" style={{ background: T.surface, border: `1px solid ${T.line}`, color: T.text }}>{item}</div>)}</div>}
        {step === 2 && <div className="flex items-center justify-center gap-2 mt-6 text-xs"><span className="rounded-lg px-3 py-2" style={{ background: `${T.violet}20`, color: T.violet }}>Goal</span><ChevronRight size={14} color={T.muted} /><span className="rounded-lg px-3 py-2" style={{ background: `${T.sky}20`, color: T.sky }}>Task</span><ChevronRight size={14} color={T.muted} /><span className="rounded-lg px-3 py-2" style={{ background: `${T.brass}20`, color: T.brass }}>Habit</span></div>}
        {step === 5 && <div className="grid grid-cols-2 gap-2 mt-6">{areas.map(area => <label key={area} className="flex items-center gap-2 rounded-xl p-3 text-xs cursor-pointer" style={{ background: T.surface, border: `1px solid ${focusAreas.includes(area) ? current.color : T.line}`, color: T.text }}><input type="checkbox" checked={focusAreas.includes(area)} onChange={() => toggleArea(area)} />{area}</label>)}</div>}
        <div className="flex items-center justify-between gap-3 mt-8"><div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${slides.length}`}>{slides.map((slide, index) => <span key={slide.title} className="h-1.5 rounded-full transition-all" style={{ width: index === step ? 24 : 7, background: index === step ? current.color : T.line }} />)}</div><div className="flex gap-2">{step > 0 && <button type="button" onClick={() => setStep(previous => previous - 1)} className="px-4 py-2.5 rounded-lg text-sm font-semibold" style={{ color: T.muted, border: `1px solid ${T.line}` }}>Back</button>}{step < slides.length - 1 ? <PrimaryBtn onClick={() => setStep(previous => previous + 1)}>Next <ChevronRight size={16} /></PrimaryBtn> : <PrimaryBtn color={T.teal} onClick={() => finish(false)}>Enter LifeOS <Check size={16} /></PrimaryBtn>}</div></div>
      </section>
    </div>
  );
}
