import React, { createContext, useContext, useMemo, useRef, useState } from "react";

const ToastCtx = createContext(null);

export function ToasterProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const remove = (id) => {
    setToasts((ts) => ts.filter((t) => t.id !== id));
    const tm = timers.current.get(id);
    if (tm) {
      clearTimeout(tm);
      timers.current.delete(id);
    }
  };

  const push = ({ type = "info", title = "", description = "", duration = 3200 } = {}) => {
    const id = crypto.randomUUID();
    const t = { id, type, title, description };
    setToasts((ts) => [t, ...ts]);
    const tm = setTimeout(() => remove(id), duration);
    timers.current.set(id, tm);
    return id;
  };

  const api = useMemo(() => ({
    push,
    success: (title, description, duration) => push({ type: "success", title, description, duration }),
    error:   (title, description, duration) => push({ type: "error",   title, description, duration }),
    info:    (title, description, duration) => push({ type: "info",    title, description, duration }),
    remove,
  }), []);

  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="toasts">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={() => api.remove(t.id)} />
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used within ToasterProvider");
  return ctx;
}

function ToastItem({ toast, onClose }) {
  const { type, title, description } = toast;
  const palette = {
    success: { ring: "var(--green)",  bg: "var(--green-50)",  icon: IconCheck },
    error:   { ring: "var(--red)",    bg: "var(--red-50)",    icon: IconError },
    info:    { ring: "var(--accent)", bg: "var(--accent-50)", icon: IconInfo },
  }[type] || { ring: "var(--accent)", bg: "var(--accent-50)", icon: IconInfo };

  const Icon = palette.icon;

  return (
    <div className="toast animate-in" style={{ borderColor: palette.ring, background: palette.bg }}>
      <div className="toast-left">
        <span className="toast-icon" style={{ background: palette.ring }}>
          <Icon />
        </span>
        <div className="toast-body">
          <div className="toast-title">{title}</div>
          {description ? <div className="toast-desc">{description}</div> : null}
        </div>
      </div>
      <button className="toast-close" onClick={onClose} aria-label="Close">×</button>
    </div>
  );
}

function IconCheck() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
      <path d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4l3.3 3.29 7.29-7.29a1 1 0 0 1 1.41 0Z" fill="white"/>
    </svg>
  );
}
function IconError() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
      <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 11H9v-2h2v2Zm0-4H9V5h2v4Z" fill="white"/>
    </svg>
  );
}
function IconInfo() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
      <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 11H9V9h2v4Zm0-6H9V5h2v2Z" fill="white"/>
    </svg>
  );
}
