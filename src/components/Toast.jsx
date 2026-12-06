import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SPRING, DURATION, EASE_OUT } from "../constants/motion";
import { Check, X, AlertCircle, AlertTriangle, Info, Volume2, Settings, Play } from "lucide-react";
import { useOptionalPreferences } from "../context/preferences";
import { useI18n } from "../i18n/index.jsx";

const ToastContext = createContext(null);

const ICONS = {
  success: <Check size={14} strokeWidth={3} />,
  error: <AlertCircle size={14} />,
  warning: <AlertTriangle size={14} />,
  info: <Info size={14} />,
  volume: <Volume2 size={14} />,
  settings: <Settings size={14} />,
  play: <Play size={14} fill="currentColor" />,
};

const COLORS = {
  success: {
    bg: "rgba(16, 185, 129, 0.08)",
    border: "rgba(16, 185, 129, 0.25)",
    icon: "#10b981",
    iconBg: "rgba(16, 185, 129, 0.12)",
    glow: "rgba(16, 185, 129, 0.15)",
  },
  error: {
    bg: "rgba(239, 68, 68, 0.08)",
    border: "rgba(239, 68, 68, 0.25)",
    icon: "#ef4444",
    iconBg: "rgba(239, 68, 68, 0.12)",
    glow: "rgba(239, 68, 68, 0.15)",
  },
  warning: {
    bg: "rgba(245, 158, 11, 0.08)",
    border: "rgba(245, 158, 11, 0.25)",
    icon: "#f59e0b",
    iconBg: "rgba(245, 158, 11, 0.12)",
    glow: "rgba(245, 158, 11, 0.15)",
  },
  info: {
    bg: "rgba(255, 255, 255, 0.05)",
    border: "rgba(255, 255, 255, 0.1)",
    icon: "var(--text-secondary)",
    iconBg: "rgba(255, 255, 255, 0.06)",
    glow: "transparent",
  },
  volume: {
    bg: "rgba(255, 107, 0, 0.08)",
    border: "rgba(255, 107, 0, 0.25)",
    icon: "#FF6B00",
    iconBg: "rgba(255, 107, 0, 0.12)",
    glow: "rgba(255, 107, 0, 0.1)",
  },
  settings: {
    bg: "rgba(99, 102, 241, 0.08)",
    border: "rgba(99, 102, 241, 0.25)",
    icon: "#6366f1",
    iconBg: "rgba(99, 102, 241, 0.12)",
    glow: "rgba(99, 102, 241, 0.1)",
  },
  play: {
    bg: "rgba(255, 107, 0, 0.08)",
    border: "rgba(255, 107, 0, 0.25)",
    icon: "#FF6B00",
    iconBg: "rgba(255, 107, 0, 0.12)",
    glow: "rgba(255, 107, 0, 0.1)",
  },
};

function ToastItem({ toast, onDismiss }) {
  const colors = COLORS[toast.type] || COLORS.info;
  // Outside the app shell (tests, isolated mounts) this resolves to English.
  const { t } = useI18n();

  return (
    <div
      layout




      onClick={() => onDismiss(toast.id)}
      role="alert"
      aria-live="polite"
      className={`toast-item toast-${toast.type || "info"}`}

    >
      {/* Subtle left accent bar */}
      <div

      />

      <div

      >
        {ICONS[toast.type] || ICONS.info}
      </div>

      <div>
        {toast.title && (
          <div

          >
            {toast.title}
          </div>
        )}
        {toast.message && (
          <div

          >
            {toast.message}
          </div>
        )}
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onDismiss(toast.id);
        }}
        className="toast-close"
        aria-label={t("common.close")}

        onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-secondary)")}
        onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
      >
        <X size={12} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);
  const preferences = useOptionalPreferences();
  const notificationsEnabled = preferences?.notifications ?? true;

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const timersRef = useRef(new Map());

  const toast = useCallback(
    (typeOrToast, titleOrMessage, message) => {
      const suppliedToast =
        typeOrToast && typeof typeOrToast === "object"
          ? typeOrToast
          : { type: typeOrToast, title: titleOrMessage, message };
      // Notification settings should quiet routine confirmations, never hide
      // a recovery path when an operation has failed.
      if (!notificationsEnabled && suppliedToast.type !== "error") return null;
      const id = ++idRef.current;
      const toastObj = { ...suppliedToast, id };
      setToasts((prev) => [...prev.slice(-4), toastObj]);
      const timer = setTimeout(() => {
        dismiss(id);
        timersRef.current.delete(id);
      }, toastObj.duration || 3000);
      timersRef.current.set(id, timer);
      return id;
    },
    [dismiss, notificationsEnabled],
  );

  // Cleanup all timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  // Stable provider value — toast lifecycle (add/dismiss) re-renders only
  // `useToast()` consumers that actually need the latest callbacks, not every
  // MovieCard in the grid on every toast spawn/expiry.
  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="toast-container"

      >
        <>
          {toasts.map((t) => (
            <div layout key={t.id}>
              <ToastItem toast={t} onDismiss={dismiss} />
            </div>
          ))}
        </>
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- hook shares a module with its provider so consumers get both from one import
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}

// Optional variant for surfaces that can render outside the app shell (tests,
// embedded previews). Callers fall back to a no-op so the action still works.
export function useOptionalToast() {
  return useContext(ToastContext) || { toast: () => {} };
}
