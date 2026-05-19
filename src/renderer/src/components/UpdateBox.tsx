import { Loader2, RefreshCw, Check } from 'lucide-react';
import type { UpdateStatusEvent } from '../../../shared/types';
import { useTranslation } from '../i18n';
import type { MessageKey } from '../i18n';

export interface UpdateBoxProps {
  updateStatus: UpdateStatusEvent;
  appVersion: string;
}

/**
 * Self-contained update status + actions card. Reads the localized status
 * from `updateStatus.messageKey` when present (preferred path now that the
 * main process emits message keys) and falls back to the literal `message`.
 */
export function UpdateBox({ updateStatus, appVersion }: UpdateBoxProps): JSX.Element {
  const { t } = useTranslation();

  const isCheckingUpdate = updateStatus.status === 'checking';
  const isDownloadingUpdate = updateStatus.status === 'downloading';
  const isUpdateBusy = isCheckingUpdate || isDownloadingUpdate;
  const canDownloadUpdate = updateStatus.status === 'available';

  const localizedStatusText = updateStatus.messageKey
    ? t(updateStatus.messageKey as MessageKey, updateStatus.messageParams)
    : updateStatus.message;
  const updateMessage = [
    appVersion ? t('update.currentVersion', { version: appVersion }) : '',
    updateStatus.version ? t('update.latestVersion', { version: updateStatus.version }) : '',
    localizedStatusText || t('update.notChecked')
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="update-box">
      <div>
        <strong>{t('update.title')}</strong>
        <span className={`model-status ${updateStatus.status === 'error' ? 'danger' : ''}`}>{updateMessage}</span>
      </div>
      <div className="update-actions">
        <button
          className="secondary-button"
          type="button"
          onClick={() => void window.studyTutor.checkForUpdates()}
          disabled={isUpdateBusy}
        >
          {isCheckingUpdate ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
          {t('update.check')}
        </button>
        {(canDownloadUpdate || isDownloadingUpdate) && (
          <button
            className="secondary-button"
            type="button"
            onClick={() => void window.studyTutor.downloadUpdate()}
            disabled={!canDownloadUpdate || isDownloadingUpdate}
          >
            {isDownloadingUpdate ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
            {isDownloadingUpdate ? t('update.downloading') : t('update.download')}
          </button>
        )}
        {updateStatus.status === 'downloaded' && (
          <button className="secondary-button" type="button" onClick={() => void window.studyTutor.installUpdate()}>
            <Check size={16} />
            {t('update.install')}
          </button>
        )}
      </div>
    </div>
  );
}
