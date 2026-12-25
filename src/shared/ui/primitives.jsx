import React from "react";

// Theme colors
export const T = {
  text: "#E4E6EB",
  muted: "#8B92A9",
  surface: "#1A1D27",
  surface2: "#232A3C",
  surface3: "#2A3247",
  line: "#323A4A",
  bg: "#0F1219",
  
  // Accent colors
  brass: "#C9A961",
  teal: "#4DB8A8",
  coral: "#F56565",
  violet: "#9B6DD6",
  sky: "#5B8DEF",
  gold: "#F2B84B",
};

// Gradients
export const GRAD = {
  [T.brass]: ["#C9A961", "#A68D50"],
  [T.teal]: ["#4DB8A8", "#37A89E"],
  [T.coral]: ["#F56565", "#E04949"],
  [T.violet]: ["#9B6DD6", "#7B56C6"],
  [T.sky]: ["#5B8DEF", "#3B7EEF"],
  [T.gold]: ["#F2B84B", "#E0A635"],
};

export const gradId = () => `grad-${Math.random().toString(36).slice(2)}`;

export function glow(color, opacity = 0.4) {
  return `0 0 20px ${color}${Math.round(opacity * 255).toString(16).padStart(2, "0")}`;
}

// UI Components
export function Panel({ children, style, className, ...props }) {
  return (
    <div
      className={`rounded-xl border transition-colors ${className || ""}`}
      style={{
        background: T.surface2,
        borderColor: T.line,
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

export function Eyebrow({ children, color = T.muted, icon: Icon }) {
  return (
    <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-widest" style={{ color: color || T.muted }}>
      {Icon && <Icon size={12} />}
      {children}
    </div>
  );
}

export function IconBtn({ children, title, onClick, danger, ...props }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="inline-flex items-center justify-center rounded-lg p-1.5 transition-colors hover:bg-opacity-50"
      style={{
        background: danger ? `${T.coral}20` : T.surface,
        color: danger ? T.coral : T.muted,
        border: `1px solid ${danger ? T.coral + "40" : T.line}`,
        cursor: "pointer",
      }}
      {...props}
    >
      {children}
    </button>
  );
}

export function PrimaryBtn({ children, onClick, color = T.brass, style, ...props }) {
  const [g1, g2] = GRAD[color] || GRAD[T.brass];
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm transition-all active:scale-95"
      style={{
        background: `linear-gradient(135deg, ${g1}, ${g2})`,
        color: "#14161C",
        border: "none",
        boxShadow: `${glow(color, 0.3)}, 0 4px 12px rgba(0,0,0,0.3)`,
        ...style,
      }}
      {...props}
    >
      {children}
    </button>
  );
}

export function Input({ type = "text", value, onChange, placeholder, ...props }) {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-colors"
      style={{
        background: T.surface,
        border: `1px solid ${T.line}`,
        color: T.text,
        fontFamily: "Inter, sans-serif",
      }}
      {...props}
    />
  );
}

export function Select({ value, onChange, children, ...props }) {
  return (
    <select
      value={value}
      onChange={onChange}
      className="w-full px-3 py-2 rounded-lg text-sm outline-none"
      style={{
        background: T.surface,
        border: `1px solid ${T.line}`,
        color: T.text,
        fontFamily: "Inter, sans-serif",
        cursor: "pointer",
      }}
      {...props}
    >
      {children}
    </select>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ background: "rgba(6,8,11,0.8)", backdropFilter: "blur(6px)" }}
      onClick={onClose}
    >
      <div
        className="rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
        style={{ background: T.surface2, border: `1px solid ${T.line}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b" style={{ borderColor: T.line }}>
          <div style={{ fontFamily: "Fraunces, serif", fontSize: 20, fontWeight: 600, color: T.text }}>
            {title}
          </div>
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg p-1"
            style={{ color: T.muted, cursor: "pointer" }}
          >
            ✕
          </button>
        </div>
        <div className="p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

export function Ring({ pct, color = T.brass, size = 80, stroke = 6, label, value }) {
  const r = (size - stroke) / 2;
  const circum = 2 * Math.PI * r;
  const offset = circum * (1 - pct);

  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ position: "absolute", inset: 0 }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={T.line} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circum}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transform: `rotate(-90deg)`, transformOrigin: `${size / 2}px ${size / 2}px`, transition: "stroke-dashoffset 0.3s" }}
        />
      </svg>
      {label && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            textAlign: "center",
          }}
        >
          <div style={{ color: T.muted, fontSize: 10 }}>{label}</div>
          {value && <div style={{ color: T.text, fontWeight: 600, fontSize: 14 }}>{value}</div>}
        </div>
      )}
    </div>
  );
}
