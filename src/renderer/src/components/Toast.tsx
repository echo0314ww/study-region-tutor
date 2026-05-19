import { CheckCircle, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../hooks/useToast';
import { useTranslation } from '../i18n';

export interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss?: (id: number) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps): JSX.Element | null {
  const { t } = useTranslation();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast ${toast.type}`}
          // Errors block real user actions, so route them through assertive
          // alerts. Success messages remain polite to avoid interrupting flow.
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
        >
          {toast.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
          <span className="toast-message">{toast.message}</span>
          {onDismiss && (
            <button
              type="button"
              className="toast-dismiss"
              aria-label={t('toast.dismiss')}
              onClick={() => onDismiss(toast.id)}
            >
              <X size={14} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
