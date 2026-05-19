import { Loader2, RefreshCw } from 'lucide-react';
import { lazy, Suspense } from 'react';
import type { DiagnosticResult } from '../../../shared/types';
import { useTranslation } from '../i18n';

const DiagnosticReport = lazy(() =>
  import('./DiagnosticReport').then((module) => ({ default: module.DiagnosticReport }))
);

export interface DiagnosticsBoxProps {
  diagnosticResult: DiagnosticResult | null;
  diagnosticError: string;
  isDiagnosticsRunning: boolean;
  onRunDiagnostics: (deepCheck?: boolean) => void;
  onCopyDiagnosticReport: (text: string) => void;
}

/**
 * Self-contained Diagnostics card: title, two action buttons (quick + deep),
 * error banner, and the lazy-loaded DiagnosticReport when a result exists.
 */
export function DiagnosticsBox({
  diagnosticResult,
  diagnosticError,
  isDiagnosticsRunning,
  onRunDiagnostics,
  onCopyDiagnosticReport
}: DiagnosticsBoxProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="diagnostic-box">
      <div className="diagnostic-box-header">
        <div>
          <strong>{t('diagnostics.title')}</strong>
          <span>{t('diagnostics.desc')}</span>
        </div>
        <button
          className="secondary-button"
          type="button"
          onClick={() => onRunDiagnostics(false)}
          disabled={isDiagnosticsRunning}
        >
          {isDiagnosticsRunning ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
          {isDiagnosticsRunning ? t('diagnostics.running') : t('diagnostics.run')}
        </button>
        <button
          className="secondary-button"
          type="button"
          onClick={() => onRunDiagnostics(true)}
          disabled={isDiagnosticsRunning}
        >
          {isDiagnosticsRunning ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
          {t('diagnostics.deep')}
        </button>
      </div>
      {diagnosticError && <div className="proxy-validation-result danger">{diagnosticError}</div>}
      {diagnosticResult && (
        <Suspense fallback={null}>
          <DiagnosticReport result={diagnosticResult} onCopy={onCopyDiagnosticReport} />
        </Suspense>
      )}
    </div>
  );
}
