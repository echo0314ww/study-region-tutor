import { useCallback, useEffect, useRef, useState } from 'react';

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error';
}

const MAX_CONCURRENT_TOASTS = 5;

export interface UseToastReturn {
  toasts: ToastItem[];
  showToast: (message: string, type?: 'success' | 'error') => void;
  dismissToast: (id: number) => void;
}

export function useToast(): UseToastReturn {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef(new Map<number, number>());

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      const id = nextIdRef.current++;
      setToasts((current) => {
        const next = [...current, { id, message, type }];
        return next.length > MAX_CONCURRENT_TOASTS
          ? next.slice(next.length - MAX_CONCURRENT_TOASTS)
          : next;
      });
      const dwellMs = type === 'error' ? 6000 : 3000;
      const timer = window.setTimeout(() => dismissToast(id), dwellMs);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  return { toasts, showToast, dismissToast };
}
