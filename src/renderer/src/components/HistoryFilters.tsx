import { Search } from 'lucide-react';
import type { StudyDifficulty, StudyItemStatus, StudySubject } from '../uiTypes';
import { STUDY_DIFFICULTIES, STUDY_STATUSES, STUDY_SUBJECTS } from '../studyLibrary';
import { useTranslation } from '../i18n';

export interface HistoryFiltersProps {
  query: string;
  subject: StudySubject | 'all';
  status: StudyItemStatus | 'all';
  difficulty: StudyDifficulty | 'all';
  updatedFrom: string;
  updatedTo: string;
  favoritesOnly: boolean;
  dueOnly: boolean;
  mistakesOnly: boolean;
  hasActiveFilters: boolean;
  onQueryChange: (value: string) => void;
  onSubjectChange: (value: StudySubject | 'all') => void;
  onStatusChange: (value: StudyItemStatus | 'all') => void;
  onDifficultyChange: (value: StudyDifficulty | 'all') => void;
  onUpdatedFromChange: (value: string) => void;
  onUpdatedToChange: (value: string) => void;
  onFavoritesOnlyChange: (value: boolean) => void;
  onDueOnlyChange: (value: boolean) => void;
  onMistakesOnlyChange: (value: boolean) => void;
  onClearFilters: () => void;
}

/**
 * Toolbar with search + subject/status/difficulty selects + date range +
 * favorites/due/mistakes toggles + clear-all button. All state lives in the
 * parent so the filtered list is a single derived computation.
 */
export function HistoryFilters({
  query,
  subject,
  status,
  difficulty,
  updatedFrom,
  updatedTo,
  favoritesOnly,
  dueOnly,
  mistakesOnly,
  hasActiveFilters,
  onQueryChange,
  onSubjectChange,
  onStatusChange,
  onDifficultyChange,
  onUpdatedFromChange,
  onUpdatedToChange,
  onFavoritesOnlyChange,
  onDueOnlyChange,
  onMistakesOnlyChange,
  onClearFilters
}: HistoryFiltersProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="history-toolbar">
      <label className="history-search">
        <Search size={15} />
        <input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={t('studyLibrary.searchPlaceholder')}
          spellCheck={false}
        />
      </label>
      <select value={subject} onChange={(event) => onSubjectChange(event.target.value as StudySubject | 'all')}>
        <option value="all">{t('studyLibrary.allSubjects')}</option>
        {STUDY_SUBJECTS.map((item) => (
          <option key={item} value={item}>
            {t(`subject.${item}` as const)}
          </option>
        ))}
      </select>
      <select value={status} onChange={(event) => onStatusChange(event.target.value as StudyItemStatus | 'all')}>
        <option value="all">{t('studyLibrary.allStatuses')}</option>
        {STUDY_STATUSES.map((item) => (
          <option key={item} value={item}>
            {t(`status.${item}` as const)}
          </option>
        ))}
      </select>
      <select
        value={difficulty}
        onChange={(event) => onDifficultyChange(event.target.value as StudyDifficulty | 'all')}
        aria-label={t('studyItem.difficulty')}
      >
        <option value="all">{t('studyLibrary.allDifficulties')}</option>
        {STUDY_DIFFICULTIES.map((item) => (
          <option key={item} value={item}>
            {t(`difficulty.${item}` as const)}
          </option>
        ))}
      </select>
      <label className="history-date-filter">
        <span>{t('studyLibrary.dateFrom')}</span>
        <input
          type="date"
          value={updatedFrom}
          onChange={(event) => onUpdatedFromChange(event.target.value)}
          aria-label={t('studyLibrary.dateFrom')}
        />
      </label>
      <label className="history-date-filter">
        <span>{t('studyLibrary.dateTo')}</span>
        <input
          type="date"
          value={updatedTo}
          onChange={(event) => onUpdatedToChange(event.target.value)}
          aria-label={t('studyLibrary.dateTo')}
        />
      </label>
      <label className="history-favorite-filter">
        <input
          type="checkbox"
          checked={favoritesOnly}
          onChange={(event) => onFavoritesOnlyChange(event.target.checked)}
        />
        {t('studyLibrary.showFavorites')}
      </label>
      <label className="history-favorite-filter">
        <input
          type="checkbox"
          checked={dueOnly}
          onChange={(event) => onDueOnlyChange(event.target.checked)}
        />
        {t('studyLibrary.showDue')}
      </label>
      <label className="history-favorite-filter">
        <input
          type="checkbox"
          checked={mistakesOnly}
          onChange={(event) => onMistakesOnlyChange(event.target.checked)}
        />
        {t('studyLibrary.showMistakes')}
      </label>
      <button className="secondary-button" type="button" onClick={onClearFilters} disabled={!hasActiveFilters}>
        {t('studyLibrary.clearFilters')}
      </button>
    </div>
  );
}
