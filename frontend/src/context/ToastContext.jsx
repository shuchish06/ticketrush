import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import InfoRoundedIcon from '@mui/icons-material/InfoRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';

const ToastContext = createContext(null);

const DEFAULT_DURATIONS = {
  success: 4000,
  info: 4000,
  warning: 6000,
  error: 0, // Stays until dismissed
};

const VARIANT_CONFIGS = {
  success: {
    color: '#10B981',
    role: 'status',
    defaultTitle: 'Success',
    Icon: CheckCircleRoundedIcon,
  },
  error: {
    color: '#EF4444',
    role: 'alert',
    defaultTitle: 'Error',
    Icon: ErrorRoundedIcon,
  },
  warning: {
    color: '#F59E0B',
    role: 'alert',
    defaultTitle: 'Warning',
    Icon: WarningAmberRoundedIcon,
  },
  info: {
    color: '#3B82F6',
    role: 'status',
    defaultTitle: 'Info',
    Icon: InfoRoundedIcon,
  },
};

function ToastItem({ toast, onDismiss }) {
  const { id, type = 'success', title, message, action, duration } = toast;
  const config = VARIANT_CONFIGS[type] || VARIANT_CONFIGS.success;
  const IconComponent = config.Icon;

  const totalDuration = duration !== undefined ? duration : (DEFAULT_DURATIONS[type] || 0);
  const [timeLeft, setTimeLeft] = useState(totalDuration);
  const [isPaused, setIsPaused] = useState(false);
  const lastTickRef = useRef(Date.now());

  useEffect(() => {
    if (totalDuration <= 0) return undefined;

    lastTickRef.current = Date.now();
    const interval = setInterval(() => {
      if (!isPaused) {
        const now = Date.now();
        const delta = now - lastTickRef.current;
        setTimeLeft((prev) => {
          const next = prev - delta;
          if (next <= 0) {
            clearInterval(interval);
            onDismiss(id);
            return 0;
          }
          return next;
        });
      }
      lastTickRef.current = Date.now();
    }, 50);

    return () => clearInterval(interval);
  }, [id, isPaused, totalDuration, onDismiss]);

  const progressPercent = totalDuration > 0 ? Math.max(0, Math.min(100, (timeLeft / totalDuration) * 100)) : 100;

  return (
    <Box
      role={config.role}
      aria-live={config.role === 'alert' ? 'assertive' : 'polite'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        lastTickRef.current = Date.now();
        setIsPaused(false);
      }}
      onFocus={() => setIsPaused(true)}
      onBlur={() => {
        lastTickRef.current = Date.now();
        setIsPaused(false);
      }}
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        maxWidth: 440,
        backgroundColor: '#142923',
        color: '#FFFFFF',
        borderRadius: '12px',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 14px 34px rgba(0, 0, 0, 0.38), 0 4px 12px rgba(0, 0, 0, 0.22)',
        overflow: 'hidden',
        pointerEvents: 'auto',
        transition: 'transform 0.2s ease, opacity 0.2s ease',
        '@media (prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      }}
    >
      {/* MAIN CONTENT ROW */}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', p: '14px 16px 12px 16px', gap: 1.5 }}>
        {/* VARIANT ICON */}
        <Box sx={{ color: config.color, display: 'flex', alignItems: 'center', mt: 0.2, flexShrink: 0 }}>
          <IconComponent sx={{ fontSize: 22 }} />
        </Box>

        {/* TITLE & MESSAGE */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box
            component="div"
            sx={{
              fontWeight: 700,
              fontSize: '0.95rem',
              color: '#FFFFFF',
              lineHeight: 1.3,
              mb: message ? 0.35 : 0,
            }}
          >
            {title || config.defaultTitle}
          </Box>

          {message && (
            <Box
              component="div"
              sx={{
                fontSize: '0.85rem',
                color: '#D1D5DB',
                lineHeight: 1.4,
                wordBreak: 'break-word',
              }}
            >
              {message}
            </Box>
          )}

          {/* ACTION BUTTON */}
          {action && action.label && (
            <Box sx={{ mt: 1 }}>
              <button
                type="button"
                onClick={() => {
                  if (typeof action.onClick === 'function') {
                    action.onClick();
                  }
                  onDismiss(id);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#34D399',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  outline: 'none',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.outline = '2px solid #34D399';
                  e.currentTarget.style.outlineOffset = '2px';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.outline = 'none';
                }}
              >
                {action.label}
              </button>
            </Box>
          )}
        </Box>

        {/* CLOSE BUTTON (32px with focus ring) */}
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => onDismiss(id)}
          style={{
            width: 32,
            height: 32,
            minWidth: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'transparent',
            border: 'none',
            borderRadius: '6px',
            color: '#9CA3AF',
            cursor: 'pointer',
            padding: 0,
            marginLeft: 4,
            transition: 'color 0.15s, background-color 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = '#FFFFFF';
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = '#9CA3AF';
            e.currentTarget.style.backgroundColor = 'transparent';
          }}
          onFocus={(e) => {
            e.currentTarget.style.outline = '2px solid #34D399';
            e.currentTarget.style.outlineOffset = '2px';
            e.currentTarget.style.color = '#FFFFFF';
          }}
          onBlur={(e) => {
            e.currentTarget.style.outline = 'none';
            e.currentTarget.style.color = '#9CA3AF';
          }}
        >
          <CloseRoundedIcon sx={{ fontSize: 18 }} />
        </button>
      </Box>

      {/* THIN PROGRESS TIMER BAR (full width for sticky errors) */}
      <Box sx={{ width: '100%', height: '3px', backgroundColor: 'rgba(255, 255, 255, 0.08)' }}>
        <Box
          sx={{
            height: '100%',
            width: totalDuration > 0 ? `${progressPercent}%` : '100%',
            backgroundColor: config.color,
            transition: totalDuration > 0 && !isPaused ? 'width 0.05s linear' : 'none',
            '@media (prefers-reduced-motion: reduce)': {
              transition: 'none',
            },
          }}
        />
      </Box>
    </Box>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const show = useCallback((payload, explicitType) => {
    let opts = {};
    if (typeof payload === 'string') {
      opts = { message: payload };
    } else if (payload && typeof payload === 'object') {
      opts = { ...payload };
    }

    const type = explicitType || opts.type || 'success';
    const title = opts.title || '';
    const message = opts.message || '';
    const action = opts.action || null;
    const duration = opts.duration;

    setToasts((prev) => {
      // Deduplicate/merge repeats of the same message
      const existingIdx = prev.findIndex(
        (t) => t.type === type && t.message === message && t.title === title
      );

      const newToast = {
        id: existingIdx >= 0 ? prev[existingIdx].id : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type,
        title,
        message,
        action,
        duration,
      };

      let next;
      if (existingIdx >= 0) {
        next = [...prev];
        next[existingIdx] = newToast;
      } else {
        // Up to 3 stacked at once, newest at the bottom
        next = [...prev, newToast];
        if (next.length > 3) {
          next = next.slice(next.length - 3);
        }
      }
      return next;
    });
  }, []);

  const api = useMemo(
    () => ({
      show: (opts) => show(opts),
      success: (opts) => show(opts, 'success'),
      error: (opts) => show(opts, 'error'),
      warning: (opts) => show(opts, 'warning'),
      info: (opts) => show(opts, 'info'),
      dismiss,
    }),
    [show, dismiss]
  );

  const stack =
    toasts.length > 0 ? (
      <Box
        sx={{
          position: 'fixed',
          top: { xs: 16, sm: 24 },
          right: { xs: 16, sm: 24 },
          left: { xs: 16, sm: 'auto' },
          width: { xs: 'calc(100% - 32px)', sm: 'auto' },
          maxWidth: 440,
          zIndex: 10000,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          alignItems: { xs: 'stretch', sm: 'flex-end' },
          pointerEvents: 'none',
        }}
      >
        {toasts.map((item) => (
          <ToastItem key={item.id} toast={item} onDismiss={dismiss} />
        ))}
      </Box>
    ) : null;

  return (
    <ToastContext.Provider value={api}>
      {children}
      {typeof document !== 'undefined' && stack ? createPortal(stack, document.body) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    // Graceful fallback if used outside ToastProvider
    return {
      show: (p) => console.log('Toast:', p),
      success: (p) => console.log('Toast success:', p),
      error: (p) => console.log('Toast error:', p),
      warning: (p) => console.log('Toast warning:', p),
      info: (p) => console.log('Toast info:', p),
      dismiss: () => {},
    };
  }
  return context;
}
