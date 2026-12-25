import React, { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail, UserRound, ArrowLeft } from "lucide-react";
import { T, PrimaryBtn, Input } from "../shared/ui/primitives";
import { authApi } from "./authApi";

const passwordHint = "8+ characters, with uppercase, lowercase, and a number";

export function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState(() => window.location.pathname === "/reset-password" ? "reset" : "login");
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);

  const changeMode = next => { setMode(next); setError(""); setMessage(""); };
  const submit = async event => {
    event.preventDefault(); setError(""); setMessage("");
    if ((mode === "signup" || mode === "reset") && form.password !== form.confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      if (mode === "forgot") { const result = await authApi.forgotPassword(form.email); setMessage(result.message); }
      else if (mode === "reset") { await authApi.resetPassword({ token: new URLSearchParams(window.location.search).get("token"), password: form.password }); setMode("login"); setMessage("Password reset successfully. Sign in with your new password."); window.history.replaceState({}, "", "/login"); }
      else { const result = mode === "signup" ? await authApi.signup(form) : await authApi.login(form); onAuthenticated(result.user); }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const title = mode === "signup" ? "Create your LifeOS" : mode === "forgot" || mode === "reset" ? "Reset your password" : "Welcome back";
  return (
    <main className="min-h-screen flex items-center justify-center p-5" style={{ background: `radial-gradient(circle at 15% 15%, ${T.brass}18, transparent 38%), ${T.bg}`, fontFamily: "Inter, sans-serif" }}>
      <section className="w-full max-w-md" aria-labelledby="auth-title">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-4" style={{ background: `${T.brass}22`, color: T.brass }}><LockKeyhole size={23} /></div>
          <div className="text-xs uppercase tracking-[0.3em] font-semibold" style={{ color: T.brass }}>LifeOS</div>
          <h1 id="auth-title" className="mt-3 text-3xl font-semibold" style={{ color: T.text, fontFamily: "Fraunces, serif" }}>{title}</h1>
          <p className="mt-2 text-sm" style={{ color: T.muted }}>{mode === "signup" ? "A calmer home for the life you are building." : mode === "forgot" ? "We will help you get back in." : "Your days, gathered in one place."}</p>
        </div>
        <form onSubmit={submit} className="rounded-2xl border p-6 sm:p-8 space-y-4" style={{ background: `${T.surface}ee`, borderColor: T.line, boxShadow: "0 24px 80px rgba(0,0,0,.28)" }}>
          {mode === "signup" && <label className="block"><span className="text-xs font-semibold" style={{ color: T.muted }}>Name</span><div className="relative mt-1"><UserRound size={16} className="absolute left-3 top-3" color={T.muted} /><Input required autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your name" style={{ paddingLeft: 38 }} /></div></label>}
          <label className="block"><span className="text-xs font-semibold" style={{ color: T.muted }}>Email</span><div className="relative mt-1"><Mail size={16} className="absolute left-3 top-3" color={T.muted} /><Input required type="email" autoComplete="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" style={{ paddingLeft: 38 }} /></div></label>
          {mode !== "forgot" && <label className="block"><span className="text-xs font-semibold" style={{ color: T.muted }}>Password</span><div className="relative mt-1"><Input required type={visible ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Your password" style={{ paddingRight: 42 }} /><button type="button" title={visible ? "Hide password" : "Show password"} onClick={() => setVisible(v => !v)} className="absolute right-2 top-2 p-1" style={{ color: T.muted }}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{(mode === "signup" || mode === "reset") && <span className="text-xs mt-1 block" style={{ color: T.muted }}>{passwordHint}</span>}</label>}
          {(mode === "signup" || mode === "reset") && <label className="block"><span className="text-xs font-semibold" style={{ color: T.muted }}>Confirm password</span><Input required type="password" autoComplete="new-password" value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })} placeholder="Repeat your password" /></label>}
          {error && <div role="alert" className="rounded-lg px-3 py-2 text-sm" style={{ color: T.coral, background: `${T.coral}15`, border: `1px solid ${T.coral}44` }}>{error}</div>}
          {message && <div role="status" className="rounded-lg px-3 py-2 text-sm" style={{ color: T.teal, background: `${T.teal}15`, border: `1px solid ${T.teal}44` }}>{message}</div>}
          <PrimaryBtn type="submit" disabled={busy} style={{ width: "100%", opacity: busy ? .65 : 1 }}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset instructions" : mode === "reset" ? "Set new password" : "Sign in"}</PrimaryBtn>
          <div className="text-center text-sm" style={{ color: T.muted }}>{mode === "login" && <button type="button" onClick={() => changeMode("forgot")} style={{ color: T.sky }}>Forgot password?</button>}{(mode === "forgot" || mode === "reset") && <button type="button" onClick={() => changeMode("login")} className="inline-flex items-center gap-1" style={{ color: T.sky }}><ArrowLeft size={14} /> Back to sign in</button>}</div>
          {(mode === "login" || mode === "signup") && <div className="pt-2 text-center text-sm" style={{ color: T.muted }}>{mode === "login" ? "New to LifeOS?" : "Already have an account?"} <button type="button" onClick={() => changeMode(mode === "login" ? "signup" : "login")} className="font-semibold" style={{ color: T.brass }}>{mode === "login" ? "Create one" : "Sign in"}</button></div>}
        </form>
      </section>
    </main>
  );
}
