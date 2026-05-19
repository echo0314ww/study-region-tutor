import { Component, type ErrorInfo, type ReactNode } from 'react';
import { translateMessage } from '../i18n';
import type { TutorLocale } from '../i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
  locale?: TutorLocale;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const locale = this.props.locale ?? 'zh-CN';
    const t = (key: 'errorBoundary.title' | 'errorBoundary.body' | 'errorBoundary.reset' | 'errorBoundary.reload'): string =>
      translateMessage(locale, key as never);

    return (
      <div className="error-boundary" role="alertdialog" aria-live="assertive">
        <div className="error-boundary-card">
          <h2>{t('errorBoundary.title')}</h2>
          <p>{t('errorBoundary.body')}</p>
          {this.state.error && (
            <pre className="error-boundary-detail">{this.state.error.message}</pre>
          )}
          <div className="error-boundary-actions">
            <button className="secondary-button" type="button" onClick={this.handleReset}>
              {t('errorBoundary.reset')}
            </button>
            <button className="primary-button" type="button" onClick={this.handleReload}>
              {t('errorBoundary.reload')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
