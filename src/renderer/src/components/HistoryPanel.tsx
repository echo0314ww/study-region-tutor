import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StudyItem, StudyItemPatch, StudyItemStatus, StudyReviewGrade, StudySubject, StudyDifficulty } from '../uiTypes';
import {
  filterStudyItems,
  mergeStudyItems,
  studyDashboardStats,
  studyLibraryStats,
  tagsFromText
} from '../studyLibrary';
import type { StudyBackupMergeStrategy, StudyLibraryBackup, StudyLibraryExportFormat } from '../../../shared/types';
import { useTranslation } from '../i18n';
import { HistoryBackupBar } from './HistoryBackupBar';
import { HistoryDashboardCards } from './HistoryDashboardCards';
import { HistoryFilters } from './HistoryFilters';
import { HistoryItemCard, type HistoryItemDraft } from './HistoryItemCard';
import { HistoryStats } from './HistoryStats';
import { LazyMount } from './LazyMount';

const EAGER_ITEM_COUNT = 12;

type StudyItemDraft = HistoryItemDraft;

export interface HistoryPanelProps {
  studyItems: StudyItem[];
  appVersion: string;
  onRestore: (item: StudyItem) => void;
  onUpdate: (id: string, patch: StudyItemPatch) => void;
  onReview: (id: string, grade: StudyReviewGrade) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onExport: (format: StudyLibraryExportFormat, items: StudyItem[]) => void;
  onReplaceItems: (items: StudyItem[]) => void;
  exportStatus: string;
}

function formatTimeWithLocale(value: string, locale: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString(locale, { hour12: false });
}

function draftPatch(draft: StudyItemDraft): StudyItemPatch {
  const patch: StudyItemPatch = {};

  if (draft.title !== undefined) {
    patch.title = draft.title;
  }

  if (draft.tagsText !== undefined) {
    patch.tags = tagsFromText(draft.tagsText);
  }

  if (draft.mistakeReason !== undefined) {
    patch.mistakeReason = draft.mistakeReason;
  }

  return patch;
}

export function HistoryPanel({
  studyItems,
  appVersion,
  onRestore,
  onUpdate,
  onReview,
  onDelete,
  onClear,
  onExport,
  onReplaceItems,
  exportStatus
}: HistoryPanelProps): JSX.Element {
  const { t, locale } = useTranslation();
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState<StudySubject | 'all'>('all');
  const [status, setStatus] = useState<StudyItemStatus | 'all'>('all');
  const [difficulty, setDifficulty] = useState<StudyDifficulty | 'all'>('all');
  const [updatedFrom, setUpdatedFrom] = useState('');
  const [updatedTo, setUpdatedTo] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [dueOnly, setDueOnly] = useState(false);
  const [mistakesOnly, setMistakesOnly] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, StudyItemDraft>>({});
  const [backupStatus, setBackupStatus] = useState('');
  const [mergeStrategy, setMergeStrategy] = useState<StudyBackupMergeStrategy>('merge-prefer-imported');
  const draftTimerRef = useRef<number | undefined>(undefined);
  const formatTime = useCallback((value: string) => formatTimeWithLocale(value, locale), [locale]);
  const stats = useMemo(() => studyLibraryStats(studyItems), [studyItems]);
  const dashboardStats = useMemo(() => studyDashboardStats(studyItems), [studyItems]);
  const filteredItems = useMemo(
    () => filterStudyItems(studyItems, {
      query, subject, status, difficulty, favoritesOnly, dueOnly, mistakesOnly,
      updatedFrom: updatedFrom || undefined,
      updatedTo: updatedTo || undefined
    }),
    [difficulty, dueOnly, favoritesOnly, mistakesOnly, query, status, studyItems, subject, updatedFrom, updatedTo]
  );
  const hasActiveFilters = Boolean(
    query.trim() || subject !== 'all' || status !== 'all' || difficulty !== 'all' ||
    favoritesOnly || dueOnly || mistakesOnly || updatedFrom || updatedTo
  );
  const clearFilters = useCallback((): void => {
    setQuery('');
    setSubject('all');
    setStatus('all');
    setDifficulty('all');
    setUpdatedFrom('');
    setUpdatedTo('');
    setFavoritesOnly(false);
    setDueOnly(false);
    setMistakesOnly(false);
  }, []);
  const updateDraft = useCallback((id: string, patch: StudyItemDraft): void => {
    setDrafts((current) => ({
      ...current,
      [id]: {
        ...current[id],
        ...patch
      }
    }));
  }, []);
  const commitDraft = useCallback(
    (id: string): void => {
      if (draftTimerRef.current !== undefined) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = undefined;
      }

      const draft = drafts[id];

      if (!draft) {
        return;
      }

      onUpdate(id, draftPatch(draft));
      setDrafts((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    },
    [drafts, onUpdate]
  );

  const handleExportBackup = useCallback(async (): Promise<void> => {
    setBackupStatus(t('studyLibrary.exporting'));

    try {
      const backup: StudyLibraryBackup = {
        version: 1,
        exportedAt: new Date().toISOString(),
        appVersion,
        itemCount: studyItems.length,
        items: studyItems.map((item) => ({
          ...item,
          turns: item.turns.map((turn) => ({ role: turn.role, content: turn.content }))
        }))
      };
      const result = await window.studyTutor.exportStudyBackup(backup);
      setBackupStatus(result.saved ? t('studyLibrary.exported', { path: result.path || '' }) : t('studyLibrary.exportCancelled'));
    } catch (error) {
      setBackupStatus(t('studyLibrary.exportFailed', { error: error instanceof Error ? error.message : String(error) }));
    }
  }, [appVersion, studyItems, t]);

  const handleImportBackup = useCallback(async (): Promise<void> => {
    setBackupStatus(t('studyLibrary.importing'));

    try {
      const result = await window.studyTutor.importStudyBackup();

      if (!result.imported || !result.backup) {
        setBackupStatus(t('studyLibrary.importCancelled'));
        return;
      }

      const importedItems = result.backup.items.map((item) => ({
        ...item,
        turns: item.turns.map((turn) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          role: turn.role,
          content: turn.content
        }))
      })) as StudyItem[];

      const merged = mergeStudyItems(studyItems, importedItems, mergeStrategy);
      onReplaceItems(merged);
      setBackupStatus(t('studyLibrary.imported', { count: result.backup.itemCount, mode: mergeStrategy === 'replace' ? t('studyLibrary.mergeReplace') : t('studyLibrary.mergePreferImported') }));
    } catch (error) {
      setBackupStatus(t('studyLibrary.importFailed', { error: error instanceof Error ? error.message : String(error) }));
    }
  }, [mergeStrategy, onReplaceItems, studyItems, t]);

  useEffect(() => {
    const entries = Object.entries(drafts);

    if (entries.length === 0) {
      return undefined;
    }

    if (draftTimerRef.current !== undefined) {
      window.clearTimeout(draftTimerRef.current);
    }

    draftTimerRef.current = window.setTimeout(() => {
      draftTimerRef.current = undefined;

      for (const [id, draft] of entries) {
        onUpdate(id, draftPatch(draft));
      }

      setDrafts((current) => {
        const next = { ...current };

        for (const [id] of entries) {
          delete next[id];
        }

        return next;
      });
    }, 350);

    return () => {
      if (draftTimerRef.current !== undefined) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = undefined;
      }
    };
  }, [drafts, onUpdate]);

  const formatDate = useCallback(
    (value: string): string => {
      if (!value) {
        return t('studyLibrary.notScheduled');
      }

      const date = new Date(value);

      if (Number.isNaN(date.getTime())) {
        return value;
      }

      return date.toLocaleDateString(locale);
    },
    [locale, t]
  );

  const resultCountText = (total: number, filtered: number): string => {
    return total === filtered
      ? t('studyLibrary.count', { count: total })
      : t('studyLibrary.filteredCount', { filtered, total });
  };

  return (
    <div className="history-page">
      <div className="history-page-header">
        <div>
          <strong>{t('studyLibrary.title')}</strong>
          <span>{t('studyLibrary.subtitle')}</span>
        </div>
        <button className="danger-button" type="button" onClick={onClear} disabled={studyItems.length === 0}>
          <Trash2 size={16} />
          {t('studyLibrary.clearAll')}
        </button>
      </div>
      <HistoryStats stats={stats} />
      <HistoryDashboardCards stats={dashboardStats} />
      <HistoryFilters
        query={query}
        subject={subject}
        status={status}
        difficulty={difficulty}
        updatedFrom={updatedFrom}
        updatedTo={updatedTo}
        favoritesOnly={favoritesOnly}
        dueOnly={dueOnly}
        mistakesOnly={mistakesOnly}
        hasActiveFilters={hasActiveFilters}
        onQueryChange={setQuery}
        onSubjectChange={setSubject}
        onStatusChange={setStatus}
        onDifficultyChange={setDifficulty}
        onUpdatedFromChange={setUpdatedFrom}
        onUpdatedToChange={setUpdatedTo}
        onFavoritesOnlyChange={setFavoritesOnly}
        onDueOnlyChange={setDueOnly}
        onMistakesOnlyChange={setMistakesOnly}
        onClearFilters={clearFilters}
      />
      <HistoryBackupBar
        studyItems={studyItems}
        filteredItems={filteredItems}
        exportStatus={exportStatus}
        backupStatus={backupStatus}
        mergeStrategy={mergeStrategy}
        onExport={onExport}
        onMergeStrategyChange={setMergeStrategy}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />
      <div className="history-count">{resultCountText(studyItems.length, filteredItems.length)}</div>
      {studyItems.length === 0 ? (
        <div className="empty-state">{t('studyLibrary.empty')}</div>
      ) : filteredItems.length === 0 ? (
        <div className="empty-state">{t('studyLibrary.noMatch')}</div>
      ) : (
        <div className="history-list">
          {filteredItems.map((item, i) => (
            <LazyMount key={item.id} eager={i < EAGER_ITEM_COUNT}>
              <HistoryItemCard
                item={item}
                index={i}
                draft={drafts[item.id]}
                formatTime={formatTime}
                formatDate={formatDate}
                onRestore={onRestore}
                onUpdate={onUpdate}
                onDelete={onDelete}
                onReview={onReview}
                onUpdateDraft={updateDraft}
                onCommitDraft={commitDraft}
              />
            </LazyMount>
          ))}
        </div>
      )}
    </div>
  );
}
