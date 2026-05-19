import { Download, Upload } from 'lucide-react';
import type { StudyBackupMergeStrategy, StudyLibraryExportFormat } from '../../../shared/types';
import type { StudyItem } from '../uiTypes';
import { useTranslation } from '../i18n';

export interface HistoryBackupBarProps {
  studyItems: StudyItem[];
  filteredItems: StudyItem[];
  exportStatus: string;
  backupStatus: string;
  mergeStrategy: StudyBackupMergeStrategy;
  onExport: (format: StudyLibraryExportFormat, items: StudyItem[]) => void;
  onMergeStrategyChange: (strategy: StudyBackupMergeStrategy) => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
}

/**
 * Two stacked rows: format-specific filtered exports (Markdown / Anki /
 * Obsidian) plus full-library JSON backup export/import with a merge strategy
 * picker. Item lists and statuses are passed down so the parent owns state.
 */
export function HistoryBackupBar({
  studyItems,
  filteredItems,
  exportStatus,
  backupStatus,
  mergeStrategy,
  onExport,
  onMergeStrategyChange,
  onExportBackup,
  onImportBackup
}: HistoryBackupBarProps): JSX.Element {
  const { t } = useTranslation();
  const noneFiltered = filteredItems.length === 0;
  const empty = studyItems.length === 0;

  return (
    <>
      <div className="history-export-row">
        <button
          className="secondary-button"
          type="button"
          onClick={() => onExport('markdown', filteredItems)}
          disabled={noneFiltered}
        >
          <Download size={16} />
          {t('studyLibrary.exportMarkdown')}
        </button>
        <button
          className="secondary-button"
          type="button"
          onClick={() => onExport('anki-csv', filteredItems)}
          disabled={noneFiltered}
        >
          <Download size={16} />
          {t('studyLibrary.exportAnki')}
        </button>
        <button
          className="secondary-button"
          type="button"
          onClick={() => onExport('obsidian', filteredItems)}
          disabled={noneFiltered}
        >
          <Download size={16} />
          {t('studyLibrary.exportObsidian')}
        </button>
        <span className="model-status">{t('studyLibrary.exportWillExport', { count: filteredItems.length })}</span>
        {exportStatus && <span className="model-status">{exportStatus}</span>}
      </div>
      <div className="history-export-row">
        <button
          className="secondary-button"
          type="button"
          onClick={onExportBackup}
          disabled={empty}
        >
          <Download size={16} />
          {t('studyLibrary.exportBackup')}
        </button>
        <select
          value={mergeStrategy}
          onChange={(event) => onMergeStrategyChange(event.target.value as StudyBackupMergeStrategy)}
          aria-label={t('studyLibrary.mergePreferImported')}
        >
          <option value="merge-prefer-imported">{t('studyLibrary.mergePreferImported')}</option>
          <option value="merge-prefer-local">{t('studyLibrary.mergePreferLocal')}</option>
          <option value="replace">{t('studyLibrary.mergeReplace')}</option>
        </select>
        <button
          className="secondary-button"
          type="button"
          onClick={onImportBackup}
        >
          <Upload size={16} />
          {t('studyLibrary.importBackup')}
        </button>
        {backupStatus && <span className="model-status">{backupStatus}</span>}
      </div>
    </>
  );
}
