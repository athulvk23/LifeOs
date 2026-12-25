import React, { useState } from "react";
import { Settings2, RotateCcw, Trash2, X } from "lucide-react";
import { T, Modal } from "./primitives";

export function ModuleSettingsMenu({ moduleName, actions = [] }) {
  const [open, setOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const runAction = () => {
    pendingAction?.run();
    setPendingAction(null);
    setOpen(false);
  };

  return (
    <>
      <div className="relative flex justify-end">
        <button
          type="button"
          aria-label={`${moduleName} settings`}
          title={`${moduleName} settings`}
          onClick={() => setOpen(value => !value)}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold"
          style={{ background: T.surface2, color: T.muted, border: `1px solid ${T.line}` }}
        >
          <Settings2 size={15} /> Settings
        </button>
        {open && (
          <div
            className="absolute right-0 top-11 z-30 w-64 rounded-xl border p-2 shadow-xl"
            style={{ background: T.surface2, borderColor: T.line }}
          >
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: T.muted }}>{moduleName}</span>
              <button type="button" aria-label="Close settings" onClick={() => setOpen(false)} style={{ color: T.muted }}><X size={14} /></button>
            </div>
            {actions.map(action => (
              <button
                type="button"
                key={action.id}
                onClick={() => action.confirm === false ? (action.run(), setOpen(false)) : setPendingAction(action)}
                className="flex w-full items-start gap-2 rounded-lg px-2 py-2.5 text-left hover:bg-opacity-70"
                style={{ color: action.danger ? T.coral : T.text, background: "transparent" }}
              >
                {action.danger ? <Trash2 size={15} style={{ marginTop: 2 }} /> : <RotateCcw size={15} style={{ marginTop: 2 }} />}
                <span>
                  <span className="block text-sm font-semibold">{action.label}</span>
                  {action.description && <span className="mt-0.5 block text-xs" style={{ color: T.muted }}>{action.description}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {pendingAction && (
        <Modal title={pendingAction.confirmTitle || `Confirm ${pendingAction.label.toLowerCase()}`} onClose={() => setPendingAction(null)}>
          <div className="space-y-4">
            <p className="text-sm" style={{ color: T.muted }}>
              {pendingAction.confirmMessage || `This will permanently remove this ${moduleName.toLowerCase()} data from this browser.`}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPendingAction(null)} className="rounded-lg px-3 py-2 text-sm" style={{ color: T.muted, border: `1px solid ${T.line}` }}>Cancel</button>
              <button type="button" onClick={runAction} className="rounded-lg px-3 py-2 text-sm font-semibold" style={{ color: "#14161C", background: T.coral }}>Confirm</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
