import React, { useState } from "react";
import { T, Panel, Eyebrow, IconBtn, PrimaryBtn, Modal } from "../../shared/ui/primitives";
import { X, Eye, EyeOff } from "lucide-react";
import { WIDGET_DEFS } from "../../shared/config/dashboard";

export function DashboardWidgetManager({ hiddenWidgets, onToggle, onClose, onSetDefault, onResetDefault, onShowAll }) {
  const [showReset, setShowReset] = useState(false);

  const toggleWidget = (id) => {
    onToggle(id);
  };

  return (
    <Modal title="Manage Dashboard Widgets" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-2">
          {Object.values(WIDGET_DEFS).map((widget) => {
            const isHidden = hiddenWidgets.includes(widget.id);
            return (
              <button
                key={widget.id}
                onClick={() => toggleWidget(widget.id)}
                className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg transition-colors"
                style={{
                  background: isHidden ? T.surface : T.surface3,
                  border: `1px solid ${T.line}`,
                }}
              >
                {isHidden ? (
                  <EyeOff size={16} color={T.muted} />
                ) : (
                  <Eye size={16} color={T.brass} />
                )}
                <span style={{ flex: 1, textAlign: "left", color: isHidden ? T.muted : T.text }}>
                  {widget.label}
                </span>
                <span style={{ fontSize: 12, color: T.muted }}>{widget.category}</span>
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 pt-3 border-t" style={{ borderColor: T.line }}>
          <PrimaryBtn color={T.teal} onClick={onSetDefault} style={{ flex: 1 }}>
            Save as default
          </PrimaryBtn>
          <button
            onClick={onShowAll}
            style={{ flex: 1, padding: "8px 16px", borderRadius: "8px", background: T.surface, color: T.muted, border: `1px solid ${T.line}`, cursor: "pointer" }}
          >
            Show all
          </button>
          <button
            onClick={() => setShowReset(true)}
            style={{
              flex: 1,
              padding: "8px 16px",
              borderRadius: "8px",
              background: T.surface,
              color: T.muted,
              border: `1px solid ${T.line}`,
              cursor: "pointer",
            }}
          >
            Reset all
          </button>
        </div>

        {showReset && (
          <div className="p-3 rounded-lg" style={{ background: `${T.coral}20`, border: `1px solid ${T.coral}40` }}>
            <div style={{ color: T.text, fontSize: 13, marginBottom: 10 }}>
              Reset all widgets to their default state?
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => { onResetDefault(); setShowReset(false); }}
                style={{
                  flex: 1,
                  padding: "6px 12px",
                  borderRadius: "6px",
                  background: T.coral,
                  color: "#14161C",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: "600",
                  fontSize: 12,
                }}
              >
                Confirm reset
              </button>
              <button
                onClick={() => setShowReset(false)}
                style={{
                  flex: 1,
                  padding: "6px 12px",
                  borderRadius: "6px",
                  background: T.surface,
                  color: T.muted,
                  border: `1px solid ${T.line}`,
                  cursor: "pointer",
                  fontWeight: "600",
                  fontSize: 12,
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
