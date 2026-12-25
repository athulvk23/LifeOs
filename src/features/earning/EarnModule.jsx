import React, { useMemo, useState } from "react";
import { BriefcaseBusiness, Check, Clipboard, ExternalLink, Plus, Trash2, Wallet } from "lucide-react";
import { T, Panel, Eyebrow, Input, Select, PrimaryBtn } from "../../shared/ui/primitives";
import { usePersisted } from "../../shared/hooks/usePersisted";

const OFFER = "I help local businesses turn their existing customer questions and reviews into a week of ready-to-post social content. I’ll make 5 posts and a simple posting plan from your public website/reviews. You only pay ₹1,000 after you approve the samples. If useful, we can do a monthly pack.";
const SCRIPT = "Hi [Name] — I noticed [specific detail about their business]. I’m putting together a few social post ideas for [business] based on the questions customers already ask. I can send 2 sample ideas free; if you like them, I can make a 5-post pack for ₹1,000, payable only after approval. Want me to send the samples?";
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function EarnModule({ onLogIncome }) {
  const [leads, setLeads] = usePersisted("lifeos:earning:leads", []);
  const [name, setName] = useState("");
  const [business, setBusiness] = useState("");
  const [contact, setContact] = useState("");
  const [copied, setCopied] = useState("");
  const [filter, setFilter] = useState("All");
  const [done, setDone] = usePersisted("lifeos:earning:daily", {});
  const today = new Date().toISOString().slice(0, 10);
  const todayDone = done[today] || [];
  const stages = ["To contact", "Contacted", "Replied", "Sample sent", "Won", "Not now"];
  const visible = useMemo(() => filter === "All" ? leads : leads.filter(x => x.stage === filter), [filter, leads]);
  const won = leads.filter(x => x.stage === "Won").length;
  const setStage = (id, stage) => setLeads(prev => prev.map(x => x.id === id ? { ...x, stage } : x));
  const addLead = () => {
    if (!name.trim() || !business.trim()) return;
    setLeads(prev => [{ id: uid(), name: name.trim(), business: business.trim(), contact: contact.trim(), stage: "To contact", createdAt: today }, ...prev]);
    setName(""); setBusiness(""); setContact("");
  };
  const copy = async (text, label) => {
    try { await navigator.clipboard.writeText(text); setCopied(label); setTimeout(() => setCopied(""), 1600); }
    catch { setCopied("Select and copy the text"); }
  };
  const tasks = ["Find 10 nearby businesses with an active social page", "Personalize and send 5 short messages", "Make 2 sample post ideas for anyone who replies", "Follow up politely with yesterday’s contacts"];
  const toggleTask = (i) => setDone(prev => ({ ...prev, [today]: todayDone.includes(i) ? todayDone.filter(n => n !== i) : [...todayDone, i] }));

  return <div className="space-y-4">
    <div className="flex items-center gap-3"><div className="rounded-xl p-3" style={{ background: `${T.teal}20`, color: T.teal }}><BriefcaseBusiness size={23} /></div><div><div style={{ color: T.text, fontFamily: "Fraunces, serif", fontSize: 25 }}>Earn with what you have</div><div style={{ color: T.muted, fontSize: 13 }}>No paid tools, inventory, or upfront spend. Your time and consistent outreach are the inputs.</div></div></div>
    <Panel style={{ padding: 18, borderColor: `${T.teal}66` }}>
      <Eyebrow color={T.teal}>Starter offer · local business content pack</Eyebrow>
      <p className="my-3 text-sm leading-6" style={{ color: T.text }}>{OFFER}</p>
      <div className="flex flex-wrap gap-2"><PrimaryBtn color={T.teal} onClick={() => copy(OFFER, "Offer copied")}><Clipboard size={15} />{copied === "Offer copied" ? "Copied" : "Copy offer"}</PrimaryBtn><a href="https://www.google.com/maps" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm" style={{ background: T.surface, color: T.text, border: `1px solid ${T.line}` }}>Find nearby businesses <ExternalLink size={14} /></a></div>
      <p className="mt-3 text-xs" style={{ color: T.muted }}>Agree on scope and payment terms in writing. Deliver original, accurate work; don’t promise follower growth or guaranteed sales.</p>
    </Panel>
    <div className="grid md:grid-cols-2 gap-4">
      <Panel style={{ padding: 16 }}><div className="flex justify-between items-center mb-3"><Eyebrow>Today’s no-cost plan</Eyebrow><span className="text-xs" style={{ color: T.teal }}>{todayDone.length}/4</span></div><div className="space-y-2">{tasks.map((task, i) => <button key={task} onClick={() => toggleTask(i)} className="w-full flex items-start gap-3 text-left p-2 rounded-lg" style={{ background: T.surface, color: todayDone.includes(i) ? T.muted : T.text, textDecoration: todayDone.includes(i) ? "line-through" : "none" }}><span className="mt-0.5 rounded-full flex items-center justify-center shrink-0" style={{ width: 18, height: 18, border: `1px solid ${todayDone.includes(i) ? T.teal : T.line}`, color: T.teal }}>{todayDone.includes(i) && <Check size={13} />}</span><span className="text-sm">{task}</span></button>)}</div></Panel>
      <Panel style={{ padding: 16 }}><div className="flex justify-between items-start gap-2"><Eyebrow>First message</Eyebrow><button onClick={() => copy(SCRIPT, "Script copied")} className="text-xs px-2 py-1 rounded" style={{ color: T.teal, background: `${T.teal}18` }}>{copied === "Script copied" ? "Copied" : "Copy"}</button></div><p className="text-sm leading-6 mt-3" style={{ color: T.text }}>{SCRIPT}</p><p className="mt-3 text-xs" style={{ color: T.muted }}>Personalize the bracketed details. Contact businesses through public channels, keep it relevant, and stop if they decline.</p></Panel>
    </div>
    <Panel style={{ padding: 16 }}>
      <div className="flex justify-between items-center gap-3 mb-3"><Eyebrow>Prospect tracker · {leads.length} leads · {won} won</Eyebrow><Select value={filter} onChange={e => setFilter(e.target.value)} style={{ width: "auto", padding: "6px 8px" }}><option>All</option>{stages.map(x => <option key={x}>{x}</option>)}</Select></div>
      <div className="grid sm:grid-cols-3 gap-2 mb-3"><Input value={name} onChange={e => setName(e.target.value)} placeholder="Contact name"/><Input value={business} onChange={e => setBusiness(e.target.value)} placeholder="Business name"/><Input value={contact} onChange={e => setContact(e.target.value)} placeholder="Public contact / notes"/></div>
      <PrimaryBtn color={T.teal} onClick={addLead} style={{ marginBottom: 12 }}><Plus size={15}/>Add prospect</PrimaryBtn>
      <div className="space-y-2">{visible.map(lead => <div key={lead.id} className="flex flex-wrap items-center gap-2 p-3 rounded-lg" style={{ background: T.surface }}><div className="flex-1 min-w-[140px]"><div className="text-sm font-semibold" style={{ color: T.text }}>{lead.business}</div><div className="text-xs" style={{ color: T.muted }}>{lead.name}{lead.contact ? ` · ${lead.contact}` : ""}</div></div><Select value={lead.stage} onChange={e => setStage(lead.id, e.target.value)} style={{ width: "auto", padding: "6px 8px" }}>{stages.map(x => <option key={x}>{x}</option>)}</Select>{lead.stage === "Won" && <button onClick={() => onLogIncome?.(lead)} className="flex items-center gap-1 text-xs px-2 py-1 rounded" style={{ color: T.teal, background: `${T.teal}18` }}><Wallet size={13}/>Log income</button>}<button title="Remove prospect" onClick={() => setLeads(prev => prev.filter(x => x.id !== lead.id))} className="p-2" style={{ color: T.muted }}><Trash2 size={14}/></button></div>)}{!visible.length && <div className="text-sm py-4 text-center" style={{ color: T.muted }}>Add your first prospect. Start with businesses you know or can research for free.</div>}</div>
    </Panel>
    <Panel style={{ padding: 16 }}><Eyebrow>Keep expectations grounded</Eyebrow><p className="text-sm leading-6 mt-2" style={{ color: T.muted }}>This is a practical starting experiment, not guaranteed income. Finding a first client may take many messages, and some businesses won’t respond. Use public business contact details, follow local outreach rules, and never pay a fee to “unlock” a job.</p></Panel>
  </div>;
}
